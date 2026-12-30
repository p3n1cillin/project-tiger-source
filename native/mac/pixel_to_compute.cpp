// SPDX-FileCopyrightText: Copyright 2026 shadPS4 Emulator Project
// SPDX-License-Identifier: GPL-2.0-or-later
// d1native on Apple's GPUs: a pixel shader that depends on nothing but its position, rewritten as a compute shader
// (pixel_to_compute.h). From the emulator's d1_fragment_to_compute.cpp.

#include <algorithm>
#include <array>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <map>
#include <optional>
#include <span>
#include <unordered_map>
#include <unordered_set>
#include <vector>

#include <spirv/unified1/spirv.hpp>

#include "pixel_to_compute.h"

namespace {

using u32 = uint32_t;
constexpr u32 D1ComputeGroupSize = PIXEL_COMPUTE_GROUP;

struct D1ComputeShader {
    std::vector<u32> code;
    u32 num_targets;
    bool implicit_samples;
};

constexpr size_t HeaderWords = 5;
constexpr size_t BoundWord = 3;

struct Instruction {
    spv::Op op;
    std::span<const u32> words; ///< with the first one, which holds the opcode and the length
};

/// Calls fn(instruction) for each; false when the code is malformed or fn returned false.
template <typename Fn>
bool ForEach(std::span<const u32> code, Fn&& fn) {
    if (code.size() < HeaderWords || code[0] != spv::MagicNumber) {
        return false;
    }
    for (size_t at = HeaderWords; at < code.size();) {
        const u32 count = code[at] >> spv::WordCountShift;
        if (count == 0 || count > code.size() - at) {
            return false;
        }
        if (!fn(Instruction{spv::Op(code[at] & spv::OpCodeMask), code.subspan(at, count)})) {
            return false;
        }
        at += count;
    }
    return true;
}

bool IsRefused(spv::Op op) {
    switch (op) {
    case spv::OpKill:
    case spv::OpTerminateInvocation:
    case spv::OpDemoteToHelperInvocation:
    case spv::OpIsHelperInvocationEXT:
    case spv::OpImageQueryLod:
    case spv::OpImageWrite:
    case spv::OpImageTexelPointer:
    case spv::OpImageSampleProjImplicitLod:
    case spv::OpImageSampleProjDrefImplicitLod:
    case spv::OpImageSparseSampleImplicitLod:
    case spv::OpImageSparseSampleDrefImplicitLod:
    case spv::OpImageSparseSampleProjImplicitLod:
    case spv::OpImageSparseSampleProjDrefImplicitLod:
    case spv::OpBeginInvocationInterlockEXT:
    case spv::OpEndInvocationInterlockEXT:
    case spv::OpDecorationGroup:
    case spv::OpGroupNonUniformQuadBroadcast:
    case spv::OpGroupNonUniformQuadSwap:
        return true;
    default:
        return (op >= spv::OpDPdx && op <= spv::OpFwidthCoarse) ||
               (op >= spv::OpAtomicLoad && op <= spv::OpAtomicXor);
    }
}

struct Output {
    u32 variable;
    u32 pointer_type;
};

struct Analysis {
    u32 entry{};
    u32 frag_coord{};
    u32 void_type{};
    u32 f32_type{};
    u32 u32_type{};
    std::map<u32, Output> outputs; ///< by location
    bool implicit_samples{};
    bool uses_position{};
    bool reads_images{};
};

std::optional<Analysis> Analyse(std::span<const u32> code) {
    Analysis a;
    std::unordered_map<u32, u32> locations, constants, pointees;
    std::unordered_map<u32, std::array<u32, 2>> vectors; // component type and count
    std::unordered_set<u32> read_only, positions; // (positions: loads of the whole vector)
    const bool walked = ForEach(code, [&](const Instruction& inst) {
        const auto& w = inst.words;
        if (IsRefused(inst.op)) {
            return false;
        }
        a.reads_images |= inst.op >= spv::OpSampledImage && inst.op <= spv::OpImageQuerySamples;
        switch (inst.op) {
        case spv::OpEntryPoint:
            if (a.entry != 0 || w[1] != spv::ExecutionModelFragment) {
                return false;
            }
            a.entry = w[2];
            return true;
        case spv::OpExecutionMode:
            return w[2] != spv::ExecutionModeDepthReplacing &&
                   w[2] != spv::ExecutionModeOriginLowerLeft;
        case spv::OpDecorate:
            switch (w[2]) {
            case spv::DecorationBuiltIn:
                if (w[3] != spv::BuiltInFragCoord) {
                    return false;
                }
                a.frag_coord = w[1];
                return true;
            case spv::DecorationLocation:
                locations[w[1]] = w[3];
                return true;
            case spv::DecorationNonWritable:
                read_only.insert(w[1]);
                return true;
            case spv::DecorationIndex: // a second blend source
                return false;
            default:
                return true;
            }
        case spv::OpMemberDecorate:
            return w[3] != spv::DecorationBuiltIn;
        case spv::OpTypeVoid:
            a.void_type = w[1];
            return true;
        case spv::OpTypeFloat:
            if (w[2] == 32) {
                a.f32_type = w[1];
            }
            return true;
        case spv::OpTypeInt:
            if (w[2] == 32 && w[3] == 0) {
                a.u32_type = w[1];
            }
            return true;
        case spv::OpTypeVector:
            vectors[w[1]] = {w[2], w[3]};
            return true;
        case spv::OpTypePointer:
            pointees[w[1]] = w[3];
            return true;
        case spv::OpConstant:
            constants[w[2]] = w[3];
            return true;
        case spv::OpVariable:
            switch (w[3]) {
            case spv::StorageClassInput:
                return w[2] == a.frag_coord;
            case spv::StorageClassOutput: {
                const auto location = locations.find(w[2]);
                const auto type = vectors.find(pointees[w[1]]);
                if (location == locations.end() || type == vectors.end() ||
                    type->second != std::array{a.f32_type, 4u}) {
                    return false;
                }
                return a.outputs.emplace(location->second, Output{w[2], w[1]}).second;
            }
            case spv::StorageClassStorageBuffer:
            case spv::StorageClassPhysicalStorageBuffer:
                return read_only.contains(w[2]);
            default:
                return true;
            }
        case spv::OpAccessChain:
        case spv::OpInBoundsAccessChain: {
            if (w[3] != a.frag_coord || a.frag_coord == 0) {
                return true;
            }
            a.uses_position = true;
            // Only x and y: a compute shader has no depth.
            const auto index = constants.find(w[4]);
            return index != constants.end() && index->second < 2;
        }
        case spv::OpLoad:
            if (a.frag_coord != 0 && w[3] == a.frag_coord) {
                a.uses_position = true;
                positions.insert(w[2]);
            }
            return true;
        case spv::OpCompositeExtract:
            return !positions.contains(w[3]) || w[4] < 2;
        case spv::OpImageSampleImplicitLod:
        case spv::OpImageSampleDrefImplicitLod:
            a.implicit_samples = true;
            return true;
        default:
            return true;
        }
    });
    if (!walked || a.entry == 0 || a.void_type == 0 || a.f32_type == 0 || a.u32_type == 0 ||
        a.outputs.empty() || a.outputs.rbegin()->first != a.outputs.size() - 1) {
        return std::nullopt;
    }
    // The same colour everywhere, from a constant: a clear. The game draws over it next, in the
    // same render pass, which costs next to nothing; as a compute pass it had one of its own (19 a
    // frame, 4.7% of the GPU's time).
    if (!a.uses_position && !a.reads_images) {
        return std::nullopt;
    }
    return a;
}

std::optional<D1ComputeShader> D1FragmentToCompute(std::span<const u32> code,
                                                   u32 first_target_binding) {
    const auto analysis = Analyse(code);
    if (!analysis) {
        return std::nullopt;
    }
    const auto& a = *analysis;
    u32 bound = code[BoundWord];
    const auto new_id = [&] { return bound++; };
    std::vector<u32> out(code.begin(), code.begin() + HeaderWords);
    out.reserve(code.size() + 256);
    const auto emit = [&](spv::Op op, std::initializer_list<u32> operands) {
        out.push_back((u32(operands.size() + 1) << spv::WordCountShift) | u32(op));
        out.insert(out.end(), operands);
    };
    const auto copy = [&](std::span<const u32> words) {
        out.insert(out.end(), words.begin(), words.end());
    };

    const u32 num_targets = u32(a.outputs.size());
    const u32 invocation = new_id(), uvec3 = new_id(), uvec3_input = new_id();
    const u32 vec4 = new_id(), uvec2 = new_id(), vec2 = new_id();
    const u32 image_type = new_id(), image_pointer = new_id();
    const u32 half = new_id(), halves = new_id(), zero = new_id(), one = new_id();
    std::vector<u32> images(num_targets);
    std::ranges::generate(images, new_id);
    u32 coord{}; // the texel written, in the entry block (which dominates every return)

    enum class Section { Head, Annotations, Types, Functions } section{};
    bool in_entry = false, in_entry_block = false;

    const auto emit_annotations = [&] {
        emit(spv::OpDecorate, {invocation, spv::DecorationBuiltIn, spv::BuiltInGlobalInvocationId});
        for (u32 i = 0; i < num_targets; ++i) {
            emit(spv::OpDecorate, {images[i], spv::DecorationDescriptorSet, 0});
            emit(spv::OpDecorate, {images[i], spv::DecorationBinding, first_target_binding + i});
            emit(spv::OpDecorate, {images[i], spv::DecorationNonReadable});
        }
    };
    // Vector types may not be declared twice, so the module's own are used where it has them.
    u32 have_uvec3{}, have_vec4{}, have_uvec2{}, have_vec2{};
    const auto emit_types = [&] {
        const auto vector = [&](u32& have, u32 id, u32 type, u32 count) {
            if (have == 0) {
                emit(spv::OpTypeVector, {id, type, count});
                have = id;
            }
        };
        vector(have_uvec3, uvec3, a.u32_type, 3);
        vector(have_vec4, vec4, a.f32_type, 4);
        vector(have_uvec2, uvec2, a.u32_type, 2);
        vector(have_vec2, vec2, a.f32_type, 2);
        emit(spv::OpTypePointer, {uvec3_input, spv::StorageClassInput, have_uvec3});
        emit(spv::OpVariable, {uvec3_input, invocation, spv::StorageClassInput});
        emit(spv::OpTypeImage,
             {image_type, a.f32_type, spv::Dim2D, 0, 0, 0, 2, spv::ImageFormatUnknown});
        emit(spv::OpTypePointer, {image_pointer, spv::StorageClassUniformConstant, image_type});
        for (const u32 image : images) {
            emit(spv::OpVariable, {image_pointer, image, spv::StorageClassUniformConstant});
        }
        emit(spv::OpConstant, {a.f32_type, half, 0x3f000000});
        emit(spv::OpConstant, {a.f32_type, zero, 0});
        emit(spv::OpConstant, {a.f32_type, one, 0x3f800000});
        emit(spv::OpConstantComposite, {have_vec2, halves, half, half});
    };
    const auto emit_start = [&] {
        const u32 id = new_id(), at = new_id(), center = new_id(), position = new_id();
        coord = new_id();
        emit(spv::OpLoad, {have_uvec3, id, invocation});
        emit(spv::OpVectorShuffle, {have_uvec2, coord, id, id, 0, 1});
        if (a.frag_coord != 0) {
            emit(spv::OpConvertUToF, {have_vec2, at, coord});
            emit(spv::OpFAdd, {have_vec2, center, at, halves});
            emit(spv::OpCompositeConstruct, {have_vec4, position, center, zero, one});
            emit(spv::OpStore, {a.frag_coord, position});
        }
    };
    const auto emit_end = [&] {
        for (u32 i = 0; i < num_targets; ++i) {
            const u32 color = new_id(), image = new_id();
            emit(spv::OpLoad, {have_vec4, color, a.outputs.at(i).variable});
            emit(spv::OpLoad, {image_type, image, images[i]});
            emit(spv::OpImageWrite, {image, coord, color});
        }
    };

    ForEach(code, [&](const Instruction& inst) {
        const auto& w = inst.words;
        const bool annotation = inst.op == spv::OpDecorate || inst.op == spv::OpMemberDecorate ||
                                inst.op == spv::OpDecorateId || inst.op == spv::OpDecorateString;
        if (section == Section::Head && annotation) {
            section = Section::Annotations;
        } else if (section <= Section::Annotations && inst.op >= spv::OpTypeVoid &&
                   inst.op <= spv::OpTypeForwardPointer) {
            emit_annotations();
            section = Section::Types;
        } else if (section == Section::Types && inst.op == spv::OpFunction) {
            emit_types();
            section = Section::Functions;
        }
        if (in_entry_block && inst.op != spv::OpVariable && inst.op != spv::OpLine &&
            inst.op != spv::OpNoLine) {
            emit_start();
            in_entry_block = false;
        }
        switch (inst.op) {
        case spv::OpCapability:
            if (w[1] == spv::CapabilityShader) {
                emit(spv::OpCapability, {spv::CapabilityStorageImageWriteWithoutFormat});
            } else if (w[1] == spv::CapabilityStorageImageWriteWithoutFormat) {
                return true;
            }
            break;
        case spv::OpEntryPoint:
            out.push_back((u32(w.size() + 1 + images.size()) << spv::WordCountShift) |
                          u32(spv::OpEntryPoint));
            out.push_back(spv::ExecutionModelGLCompute);
            copy(w.subspan(2));
            out.push_back(invocation);
            copy(images);
            return true;
        case spv::OpExecutionMode:
            if (w[2] == spv::ExecutionModeOriginUpperLeft) {
                emit(spv::OpExecutionMode, {a.entry, spv::ExecutionModeLocalSize,
                                            D1ComputeGroupSize, D1ComputeGroupSize, 1});
                return true;
            }
            if (w[2] == spv::ExecutionModeEarlyFragmentTests) {
                return true;
            }
            break;
        case spv::OpDecorate:
            // Its input and outputs become plain variables.
            if (w[2] == spv::DecorationLocation || w[2] == spv::DecorationBuiltIn ||
                w[2] == spv::DecorationFlat || w[2] == spv::DecorationNoPerspective) {
                return true;
            }
            break;
        case spv::OpTypeVector:
            if (w[2] == a.u32_type && w[3] == 3) {
                have_uvec3 = w[1];
            } else if (w[2] == a.u32_type && w[3] == 2) {
                have_uvec2 = w[1];
            } else if (w[2] == a.f32_type && w[3] == 4) {
                have_vec4 = w[1];
            } else if (w[2] == a.f32_type && w[3] == 2) {
                have_vec2 = w[1];
            }
            break;
        case spv::OpTypePointer:
            if (w[2] == spv::StorageClassInput || w[2] == spv::StorageClassOutput) {
                emit(spv::OpTypePointer, {w[1], spv::StorageClassPrivate, w[3]});
                return true;
            }
            break;
        case spv::OpVariable:
            if (w[3] == spv::StorageClassInput || w[3] == spv::StorageClassOutput) {
                emit(spv::OpVariable, {w[1], w[2], spv::StorageClassPrivate});
                return true;
            }
            break;
        case spv::OpFunction:
            in_entry = w[2] == a.entry;
            in_entry_block = false;
            break;
        case spv::OpLabel:
            copy(w);
            in_entry_block = in_entry && coord == 0;
            return true;
        case spv::OpReturn:
            if (in_entry) {
                emit_end();
            }
            break;
        case spv::OpImageSampleImplicitLod:
        case spv::OpImageSampleDrefImplicitLod: {
            const bool dref = inst.op == spv::OpImageSampleDrefImplicitLod;
            const size_t fixed = dref ? 6 : 5; // the words before the image operands
            u32 mask = w.size() > fixed ? w[fixed] : 0;
            auto operands = w.size() > fixed ? w.subspan(fixed + 1) : std::span<const u32>{};
            if ((mask & spv::ImageOperandsBiasMask) != 0) { // (it comes first)
                operands = operands.subspan(1);
                mask &= ~u32(spv::ImageOperandsBiasMask);
            }
            mask &= ~u32(spv::ImageOperandsMinLodMask); // (it comes last)
            if (w.size() > fixed && (w[fixed] & spv::ImageOperandsMinLodMask) != 0) {
                operands = operands.first(operands.size() - 1);
            }
            out.push_back(
                (u32(fixed + 2 + operands.size()) << spv::WordCountShift) |
                u32(dref ? spv::OpImageSampleDrefExplicitLod : spv::OpImageSampleExplicitLod));
            copy(w.subspan(1, fixed - 1));
            out.push_back(mask | spv::ImageOperandsLodMask);
            out.push_back(zero);
            copy(operands);
            return true;
        }
        default:
            break;
        }
        copy(w);
        return true;
    });
    out[BoundWord] = bound;
    return D1ComputeShader{std::move(out), num_targets, a.implicit_samples};
}

} // namespace

extern "C" uint32_t* d1_pixel_to_compute(const uint32_t* code, size_t words, uint32_t first_target,
                                         size_t* out_words, uint32_t* targets, int* implicit) {
    const auto made = D1FragmentToCompute({code, words}, first_target);
    if (!made) {
        return nullptr;
    }
    auto* out = static_cast<uint32_t*>(std::malloc(made->code.size() * 4));
    if (out) {
        std::memcpy(out, made->code.data(), made->code.size() * 4);
        *out_words = made->code.size();
        *targets = made->num_targets;
        *implicit = made->implicit_samples;
    }
    return out;
}

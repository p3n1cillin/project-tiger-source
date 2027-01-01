// SPDX-License-Identifier: GPL-2.0-or-later
// d1native on Apple's GPUs: rect lists without a geometry shader (rect_vertex.h). Metal has none, so the Vulkan driver runs
// one as compute: it ends the render pass, dispatches, and starts the pass again, for every rectangle.

#include <array>
#include <cstdlib>
#include <cstring>
#include <initializer_list>
#include <map>
#include <span>
#include <unordered_map>
#include <vector>

#include <spirv/unified1/spirv.hpp>

#include "rect_vertex.h"

namespace {
using u32 = uint32_t;
constexpr size_t Header = 5, Bound = 3;

struct Builder {
    std::vector<u32> words;
    void Emit(spv::Op op, std::initializer_list<u32> operands) {
        words.push_back(u32(operands.size() + 1) << spv::WordCountShift | u32(op));
        words.insert(words.end(), operands);
    }
    void Copy(std::span<const u32> w) { words.insert(words.end(), w.begin(), w.end()); }
};

template <typename Fn>
bool ForEach(std::span<const u32> code, Fn&& fn) {
    for (size_t at = Header; at < code.size();) {
        const u32 n = code[at] >> spv::WordCountShift;
        if (!n || n > code.size() - at || !fn(spv::Op(code[at] & spv::OpCodeMask), code.subspan(at, n))) return false;
        at += n;
    }
    return true;
}

std::vector<u32> Convert(std::span<const u32> code) {
    if (code.size() < Header || code[0] != spv::MagicNumber) return {};
    u32 entry{}, t_void{}, t_fn{}, t_f32{}, t_v4{}, t_v2{}, t_i32{}, t_u32{}, t_bool{}, t_bv4{};
    std::unordered_map<u32, u32> builtins, locations, pointees;
    std::unordered_map<u32, bool> inputs;  // Input and Output variables: which they are
    std::map<u32, u32> params;             // the output variable of each location
    u32 vertex{}, instance{}, position{};
    const bool ok = ForEach(code, [&](spv::Op op, std::span<const u32> w) {
        switch (op) {
        case spv::OpEntryPoint:
            if (entry || w[1] != spv::ExecutionModelVertex) return false;
            entry = w[2];
            return true;
        case spv::OpDecorate:
            if (w[2] == spv::DecorationBuiltIn) builtins[w[1]] = w[3];
            if (w[2] == spv::DecorationLocation) locations[w[1]] = w[3];
            return true;
        case spv::OpMemberDecorate: return w[3] != spv::DecorationBuiltIn;
        case spv::OpTypeVoid: t_void = w[1]; return true;
        case spv::OpTypeBool: t_bool = w[1]; return true;
        case spv::OpTypeFloat: if (w[2] == 32) t_f32 = w[1]; return true;
        case spv::OpTypeInt: if (w[2] == 32) (w[3] ? t_i32 : t_u32) = w[1]; return true;
        case spv::OpTypeVector:
            if (w[2] == t_f32 && w[3] == 4) t_v4 = w[1];
            if (w[2] == t_f32 && w[3] == 2) t_v2 = w[1];
            if (t_bool && w[2] == t_bool && w[3] == 4) t_bv4 = w[1];
            return true;
        case spv::OpTypeFunction: if (w.size() == 3 && w[2] == t_void) t_fn = w[1]; return true;
        case spv::OpTypePointer: pointees[w[1]] = w[3]; return true;
        case spv::OpVariable: {
            const u32 id = w[2], type = pointees[w[1]];
            if (w[3] == spv::StorageClassInput) {
                const auto b = builtins.find(id);
                if (b == builtins.end() || type != t_i32) return false;
                if (b->second == spv::BuiltInVertexIndex) vertex = id;
                else if (b->second == spv::BuiltInInstanceIndex) instance = id;
                else return false;
            } else if (w[3] == spv::StorageClassOutput) {
                if (const auto l = locations.find(id); l != locations.end()) {
                    if (type != t_v4 || !params.emplace(l->second, id).second) return false;
                } else if (const auto b = builtins.find(id); b != builtins.end() && b->second == spv::BuiltInPosition) {
                    if (type != t_v4) return false;
                    position = id;
                }  // clip distances and the point size: the geometry shader left them out as well
            }
            return true;
        }
        default: return true;
        }
    });
    if (!ok || !entry || !vertex || !position || !t_void || !t_fn || !t_f32 || !t_v4 || !t_i32) return {};

    u32 bound = code[Bound];
    const auto id = [&] { return bound++; };
    Builder o;
    o.words.assign(code.begin(), code.begin() + Header);
    const u32 main = id(), in_ptr = id(), out_ptr = id(), in_vertex = id(), in_instance = id();
    std::vector<std::pair<u32, u32>> values{{position, id()}};  // what the shader writes, and what this one does
    for (const auto& [l, var] : params) values.emplace_back(var, id());
    u32 c[7];
    for (u32& k : c) k = id();
    std::vector<u32> math;  // exact, like the rest of a vertex shader (gcn_translate.c, exact_op)
    // Built first: the ids it needs marked have to be known before the functions.
    Builder f;
    u32 new_bool{}, new_v2{}, new_bv4{};
    if (!t_bool) t_bool = new_bool = id();
    if (!t_v2) t_v2 = new_v2 = id();
    if (!t_bv4) t_bv4 = new_bv4 = id();
    const auto op = [&](spv::Op code_, u32 type, std::initializer_list<u32> args) {
        const u32 r = id();
        f.words.push_back(u32(args.size() + 3) << spv::WordCountShift | u32(code_));
        f.words.push_back(type);
        f.words.push_back(r);
        f.words.insert(f.words.end(), args);
        if (code_ == spv::OpFAdd || code_ == spv::OpFSub) math.push_back(r);
        return r;
    };
    f.Emit(spv::OpFunction, {t_void, main, 0, t_fn});
    f.Emit(spv::OpLabel, {id()});
    const u32 at = op(spv::OpLoad, t_i32, {in_vertex});
    const u32 rect = op(spv::OpSDiv, t_i32, {at, c[6]}), slot = op(spv::OpSRem, t_i32, {at, c[6]});
    const u32 first = op(spv::OpIMul, t_i32, {rect, c[3]});
    if (instance) f.Emit(spv::OpStore, {instance, op(spv::OpLoad, t_i32, {in_instance})});
    std::vector<std::array<u32, 3>> raw(values.size());
    for (u32 k = 0; k < 3; k++) {
        f.Emit(spv::OpStore, {vertex, op(spv::OpIAdd, t_i32, {first, c[k]})});
        op(spv::OpFunctionCall, t_void, {entry});
        for (size_t v = 0; v < values.size(); v++) raw[v][k] = op(spv::OpLoad, t_v4, {values[v].first});
    }
    // the corner is the vertex opposite the longest edge
    u32 xy[3], len[3];
    for (u32 k = 0; k < 3; k++) xy[k] = op(spv::OpVectorShuffle, t_v2, {raw[0][k], raw[0][k], 0, 1});
    for (u32 k = 0; k < 3; k++) {
        const u32 d = op(spv::OpFSub, t_v2, {xy[(k + 1) % 3], xy[(k + 2) % 3]});
        len[k] = op(spv::OpDot, t_f32, {d, d});
    }
    const u32 g01 = op(spv::OpFOrdGreaterThanEqual, t_bool, {len[0], len[1]});
    const u32 g02 = op(spv::OpFOrdGreaterThanEqual, t_bool, {len[0], len[2]});
    const u32 is0 = op(spv::OpLogicalAnd, t_bool, {g01, g02});
    const u32 g12 = op(spv::OpFOrdGreaterThanEqual, t_bool, {len[1], len[2]});
    const u32 is1 = op(spv::OpLogicalAnd, t_bool, {op(spv::OpLogicalNot, t_bool, {is0}), g12});
    const auto wide = [&](u32 b) { return op(spv::OpCompositeConstruct, t_bv4, {b, b, b, b}); };
    const u32 b0 = wide(is0), b1 = wide(is1);
    // the strip 0 1 2 3 as triangles 0 1 2 and 1 3 2: the same facing, and the same first vertex, which flat values come from
    const auto is_slot = [&](u32 k) { return op(spv::OpIEqual, t_bool, {slot, c[k]}); };
    const u32 s0 = wide(is_slot(0));
    const u32 s1 = wide(op(spv::OpLogicalOr, t_bool, {is_slot(1), is_slot(3)}));
    const u32 s3 = wide(is_slot(4));
    for (size_t v = 0; v < values.size(); v++) {
        u32 val[4];
        for (u32 j = 0; j < 3; j++)
            val[j] = op(spv::OpSelect, t_v4, {b0, raw[v][j], op(spv::OpSelect, t_v4, {b1, raw[v][(1 + j) % 3], raw[v][(2 + j) % 3]})});
        val[3] = op(spv::OpFSub, t_v4, {op(spv::OpFAdd, t_v4, {val[1], val[2]}), val[0]});
        const u32 r3 = op(spv::OpSelect, t_v4, {s3, val[3], val[2]});
        const u32 r1 = op(spv::OpSelect, t_v4, {s1, val[1], r3});
        f.Emit(spv::OpStore, {values[v].second, op(spv::OpSelect, t_v4, {s0, val[0], r1})});
    }
    f.Emit(spv::OpReturn, {});
    f.Emit(spv::OpFunctionEnd, {});

    const auto decorate = [&] {
        o.Emit(spv::OpDecorate, {in_vertex, spv::DecorationBuiltIn, spv::BuiltInVertexIndex});
        o.Emit(spv::OpDecorate, {in_instance, spv::DecorationBuiltIn, spv::BuiltInInstanceIndex});
        o.Emit(spv::OpDecorate, {values[0].second, spv::DecorationBuiltIn, spv::BuiltInPosition});
        size_t v = 1;
        for (const auto& [l, var] : params) o.Emit(spv::OpDecorate, {values[v++].second, spv::DecorationLocation, l});
        for (const u32 m : math) o.Emit(spv::OpDecorate, {m, spv::DecorationNoContraction});
    };
    bool decorated = false, declared = false;
    const bool later = code[1] >= 0x00010400;  // from SPIR-V 1.4 the interface lists every global variable
    ForEach(code, [&](spv::Op kind, std::span<const u32> w) {
        if (!decorated && kind >= spv::OpTypeVoid && kind <= spv::OpTypeForwardPointer) { decorate(); decorated = true; }
        if (!declared && kind == spv::OpFunction) {
            if (new_bool) o.Emit(spv::OpTypeBool, {new_bool});
            if (new_v2) o.Emit(spv::OpTypeVector, {new_v2, t_f32, 2});
            if (new_bv4) o.Emit(spv::OpTypeVector, {new_bv4, t_bool, 4});
            o.Emit(spv::OpTypePointer, {in_ptr, spv::StorageClassInput, t_i32});
            o.Emit(spv::OpTypePointer, {out_ptr, spv::StorageClassOutput, t_v4});
            o.Emit(spv::OpVariable, {in_ptr, in_vertex, spv::StorageClassInput});
            o.Emit(spv::OpVariable, {in_ptr, in_instance, spv::StorageClassInput});
            for (const auto& [from, to] : values) o.Emit(spv::OpVariable, {out_ptr, to, spv::StorageClassOutput});
            for (u32 k = 0; k < 7; k++) o.Emit(spv::OpConstant, {t_i32, c[k], k});
            declared = true;
        }
        switch (kind) {
        case spv::OpEntryPoint: {
            size_t end = 3;  // the name's last word holds its zero
            while ((w[end] & 0xff000000u) && end + 1 < w.size()) end++;
            std::vector<u32> list(w.begin(), w.begin() + end + 1);
            list[2] = main;
            for (const u32 i : w.subspan(end + 1))
                if (later) list.push_back(i);
            list.push_back(in_vertex);
            list.push_back(in_instance);
            for (const auto& [from, to] : values) list.push_back(to);
            list[0] = u32(list.size()) << spv::WordCountShift | u32(kind);
            o.Copy(list);
            return true;
        }
        case spv::OpDecorate:  // its inputs and outputs become plain variables
            if (w[2] == spv::DecorationBuiltIn || w[2] == spv::DecorationLocation) return true;
            break;
        case spv::OpTypePointer:
            if (w[2] == spv::StorageClassInput || w[2] == spv::StorageClassOutput) {
                o.Emit(kind, {w[1], spv::StorageClassPrivate, w[3]});
                return true;
            }
            break;
        case spv::OpVariable:
            if (w[3] == spv::StorageClassInput || w[3] == spv::StorageClassOutput) {
                o.Emit(kind, {w[1], w[2], spv::StorageClassPrivate});
                return true;
            }
            break;
        default: break;
        }
        o.Copy(w);
        return true;
    });
    if (!decorated || !declared) return {};
    o.Copy(f.words);
    o.words[Bound] = bound;
    return o.words;
}
}  // namespace

extern "C" uint32_t* d1_rect_vertex(const uint32_t* code, size_t words, size_t* out_words) {
    const auto made = Convert({code, words});
    if (made.empty()) return nullptr;
    auto* out = static_cast<uint32_t*>(std::malloc(made.size() * 4));
    if (out) { std::memcpy(out, made.data(), made.size() * 4); *out_words = made.size(); }
    return out;
}

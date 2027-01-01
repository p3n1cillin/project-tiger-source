#!/usr/bin/env python3
# Compiles the FSR 3.1.4 upscaler shader permutations the game uses (always
# inverted depth, low-resolution motion vectors and no jittered motion vectors;
# HDR, sharpening and the lanczos type vary) with glslangValidator into
# native/build/fsr3/, then writes fsr3_blobs.{h,cpp} with the blob tables the
# VK backend reads. Bindings and names come from the glslang -q reflection, so
# none is typed by hand.
import os, re, subprocess, sys

GLSLANG = os.environ.get("GLSLANG", "/opt/homebrew/bin/glslangValidator")
FFX_SDK = os.environ["FFX_SDK"]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "build", "fsr3")

# Bits of Fs3UpscalerShaderPermutationOptions (FidelityFX host private header)
OPT = {"lanczos": 1, "hdr": 2, "lowres": 4, "jitter": 8, "inverted": 16, "sharpen": 32}
OPT_D = {
    "lanczos":  "FFX_FSR3UPSCALER_OPTION_REPROJECT_USE_LANCZOS_TYPE",
    "hdr":      "FFX_FSR3UPSCALER_OPTION_HDR_COLOR_INPUT",
    "lowres":   "FFX_FSR3UPSCALER_OPTION_LOW_RESOLUTION_MOTION_VECTORS",
    "jitter":   "FFX_FSR3UPSCALER_OPTION_JITTERED_MOTION_VECTORS",
    "inverted": "FFX_FSR3UPSCALER_OPTION_INVERTED_DEPTH",
    "sharpen":  "FFX_FSR3UPSCALER_OPTION_APPLY_SHARPENING",
}
# shader file: pass enum. AMD's getPipelinePermutationFlags asks every pass for
# the same options, and the sharpen bit for ACCUMULATE_SHARPEN alone (":1").
PASSES = {
    "ffx_fsr3upscaler_prepare_inputs_pass.glsl":         "FFX_FSR3UPSCALER_PASS_PREPARE_INPUTS",
    "ffx_fsr3upscaler_luma_pyramid_pass.glsl":           "FFX_FSR3UPSCALER_PASS_LUMA_PYRAMID",
    "ffx_fsr3upscaler_shading_change_pyramid_pass.glsl": "FFX_FSR3UPSCALER_PASS_SHADING_CHANGE_PYRAMID",
    "ffx_fsr3upscaler_shading_change_pass.glsl":         "FFX_FSR3UPSCALER_PASS_SHADING_CHANGE",
    "ffx_fsr3upscaler_prepare_reactivity_pass.glsl":     "FFX_FSR3UPSCALER_PASS_PREPARE_REACTIVITY",
    "ffx_fsr3upscaler_luma_instability_pass.glsl":       "FFX_FSR3UPSCALER_PASS_LUMA_INSTABILITY",
    "ffx_fsr3upscaler_autogen_reactive_pass.glsl":       "FFX_FSR3UPSCALER_PASS_GENERATE_REACTIVE",
    "ffx_fsr3upscaler_debug_view_pass.glsl":             "FFX_FSR3UPSCALER_PASS_DEBUG_VIEW",
    "ffx_fsr3upscaler_rcas_pass.glsl":                   "FFX_FSR3UPSCALER_PASS_RCAS",
    "ffx_fsr3upscaler_accumulate_pass.glsl:0":           "FFX_FSR3UPSCALER_PASS_ACCUMULATE",
    "ffx_fsr3upscaler_accumulate_pass.glsl:1":           "FFX_FSR3UPSCALER_PASS_ACCUMULATE_SHARPEN",
}
BASE_D = {
    "FFX_GLSL": 1,
    "FFX_GPU": 1,
    "FFX_FSR3UPSCALER_OPTION_UPSAMPLE_SAMPLERS_USE_DATA_HALF": 0,
    "FFX_FSR3UPSCALER_OPTION_ACCUMULATE_SAMPLERS_USE_DATA_HALF": 0,
    "FFX_FSR3UPSCALER_OPTION_REPROJECT_SAMPLERS_USE_DATA_HALF": 1,
    "FFX_FSR3UPSCALER_OPTION_POSTPROCESSLOCKSTATUS_SAMPLERS_USE_DATA_HALF": 0,
    "FFX_FSR3UPSCALER_OPTION_UPSAMPLE_USE_LANCZOS_TYPE": 2,
}
GPU = os.path.join(FFX_SDK, "sdk", "include", "FidelityFX", "gpu")
SHADERS = os.path.join(FFX_SDK, "sdk", "src", "backends", "vk", "shaders", "fsr3upscaler")


def spv_path(shader, sharpen, mask):
    name = shader.replace("ffx_fsr3upscaler_", "").replace("_pass.glsl", "")
    return os.path.join(OUT, "spv", "%s_%s_%02x.spv" % (name, sharpen, mask))


def options_of(mask):
    o = {"lanczos": 0, "hdr": 0, "lowres": 1, "jitter": 0, "inverted": 1, "sharpen": 0}
    for k, v in OPT.items():
        if mask & v:
            o[k] = 1
    return o


def run(argv):
    p = subprocess.run(argv, capture_output=True, text=True)
    if p.returncode != 0:
        sys.stderr.write("gen_shaders: glslangValidator failed\n%s\n%s\n" % (" ".join(argv), p.stdout + p.stderr))
        sys.exit(1)
    return p.stdout


def compile_shader(shader, sharpen, mask):
    o = options_of(mask)
    o["sharpen"] = sharpen
    argv = [GLSLANG, "-e", "main", "-S", "comp", "--target-env", "vulkan1.2", "-Os",
            "-o", spv_path(shader, sharpen, mask)]
    argv += ["-D%s=%d" % (k, v) for k, v in sorted(BASE_D.items())]
    argv += ["-D%s=%d" % (OPT_D[k], o[k]) for k in OPT_D]
    argv += ["-I" + SHADERS, "-I" + GPU, "-I" + os.path.join(FFX_SDK, "sdk", "include"),
             os.path.join(SHADERS, shader)]
    run(argv)


def reflect(shader, sharpen, mask):
    o = options_of(mask)
    o["sharpen"] = sharpen
    argv = [GLSLANG, "-e", "main", "-S", "comp", "--target-env", "vulkan1.2", "-q",
            "-o", os.path.join(OUT, "spv", "reflect.spv")]
    argv += ["-D%s=%d" % (k, v) for k, v in sorted(BASE_D.items())]
    argv += ["-D%s=%d" % (OPT_D[k], o[k]) for k in OPT_D]
    argv += ["-I" + SHADERS, "-I" + GPU, "-I" + os.path.join(FFX_SDK, "sdk", "include"),
             os.path.join(SHADERS, shader)]
    out = run(argv)
    # this glslang prints a text dump: one line per resource, the GLSL name and
    # "binding N" (cb members get binding -1, implicit samplers 1001+)
    res = {"cb": [], "srv": [], "uav": [], "uavb": []}
    for line in out.splitlines():
        m = re.match(r"(\w+): .*binding (-?\d+)", line)
        if not m:
            continue
        name, binding = m.group(1), int(m.group(2))
        if binding < 0 or name.startswith("s_"):
            continue
        if name.startswith("cb"):
            # AMD looks buffers up by name: "cbFSR3UPSCALER_t" in the shader is "cbFSR3Upscaler" there.
            res["cb"].append((name.removesuffix("_t").replace("FSR3UPSCALER", "FSR3Upscaler"), binding))
        elif name.startswith("rw"):
            # every rw_* of the FSR 3 upscaler is a storage IMAGE (uimage2D /
            # image2D, GL types 904d and 9063): it has no storage buffer
            if "904d" not in line and "9063" not in line:
                sys.stderr.write("gen_shaders: %s: rw_* %s is not a storage image, raw:\n%s\n" % (shader, name, line))
                sys.exit(1)
            res["uav"].append((name, binding))
        elif name.startswith("r"):
            res["srv"].append((name, binding))
    if not (res["cb"] or res["srv"] or res["uav"] or res["uavb"]):
        sys.stderr.write("gen_shaders: no reflection for %s mask %x, raw:\n%s\n" % (shader, mask, out))
        sys.exit(1)
    return res


def emit(entries):
    with open(os.path.join(OUT, "fsr3_blobs.h"), "w") as f:
        f.write("""// generated by gen_shaders.py - do not edit
#pragma once
#include <FidelityFX/host/ffx_types.h>
#include <FidelityFX/host/ffx_fsr3upscaler.h>

struct Fsr3UpscalerBlob
{
    FfxFsr3UpscalerPass pass;
    uint32_t            options;
    const FfxShaderBlob* blob;
};

extern const Fsr3UpscalerBlob fsr3UpscalerBlobs[];
extern const uint32_t fsr3UpscalerBlobCount;
""")
    cpp = ["// generated by gen_shaders.py - do not edit", '#include "fsr3_blobs.h"']
    table = []
    for i, (shader, sharpen, enum, mask, res) in enumerate(entries):
        with open(spv_path(shader, sharpen, mask), "rb") as f:
            code = f.read()
        cpp.append("static const uint8_t fsr3spv%d[] = {%s};" % (i, ",".join(str(b) for b in code)))
        arr = {}
        for kind in ("cb", "srv", "uav", "uavb"):
            items = res[kind]
            cpp.append("static const char* fsr3%sn%d[] = {%s};" % (kind, i, ",".join('"%s"' % n for n, _ in items) or "0"))
            cpp.append("static const uint32_t fsr3%sb%d[] = {%s};" % (kind, i, ",".join(str(s) for _, s in items) or "0"))
            cpp.append("static const uint32_t fsr3%sc%d[] = {%s};" % (kind, i, ",".join("1" for _ in items) or "0"))
            cpp.append("static const uint32_t fsr3%ss%d[] = {%s};" % (kind, i, ",".join("0" for _ in items) or "0"))
            arr[kind] = len(items)
        blob = ("static const FfxShaderBlob fsr3blob%(i)d = {fsr3spv%(i)d, sizeof(fsr3spv%(i)d),"
                " %(cb)d, %(srv)d, %(uav)d, 0, %(uavb)d, 0, 0,"
                " fsr3cbn%(i)d, fsr3cbb%(i)d, fsr3cbc%(i)d, fsr3cbs%(i)d,"
                " fsr3srvn%(i)d, fsr3srvb%(i)d, fsr3srvc%(i)d, fsr3srvs%(i)d,"
                " fsr3uavn%(i)d, fsr3uavb%(i)d, fsr3uavc%(i)d, fsr3uavs%(i)d,"
                " nullptr, nullptr, nullptr, nullptr,"
                " fsr3uavbn%(i)d, fsr3uavbb%(i)d, fsr3uavbc%(i)d, fsr3uavbs%(i)d,"
                " nullptr, nullptr, nullptr, nullptr,"
                " nullptr, nullptr, nullptr, nullptr};")
        counts = dict(arr)
        counts["i"] = i
        cpp.append(blob % counts)
        table.append("{%s, 0x%xu, &fsr3blob%d}" % (enum, mask, i))
    cpp.append("const Fsr3UpscalerBlob fsr3UpscalerBlobs[] = {%s};" % ",".join(table))
    cpp.append("const uint32_t fsr3UpscalerBlobCount = %d;" % len(entries))
    with open(os.path.join(OUT, "fsr3_blobs.cpp"), "w") as f:
        f.write("\n".join(cpp) + "\n")


def main():
    if not FFX_SDK or not os.path.isdir(os.path.join(FFX_SDK, "sdk")):
        sys.exit("gen_shaders: FFX_SDK must point at AMD's fidelityfx-sdk-1.1.4 tree")
    os.makedirs(os.path.join(OUT, "spv"), exist_ok=True)
    entries = []
    for shader, enum in sorted(PASSES.items()):
        name, _, sharpen = shader.partition(":")
        sharpen = 1 if sharpen == "1" else 0
        # HDR on and off, both lanczos types. 32 bit (no FFX_HALF), wave 32.
        for varying in (0, OPT["lanczos"], OPT["hdr"], OPT["hdr"] | OPT["lanczos"]):
            mask = OPT["lowres"] | OPT["inverted"] | (OPT["sharpen"] if sharpen else 0) | varying
            compile_shader(name, sharpen, mask)
            entries.append((name, sharpen, enum, mask, reflect(name, sharpen, mask)))
    emit(entries)
    print("gen_shaders: %d permutations" % len(entries))


main()

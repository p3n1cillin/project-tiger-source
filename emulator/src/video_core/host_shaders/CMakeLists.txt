# SPDX-FileCopyrightText: Copyright 2023 Citra Emulator Project
# SPDX-License-Identifier: GPL-2.0-or-later

if (TARGET glslang-standalone)
    set(GLSLANG_COMPILER glslang-standalone)
elseif (TARGET glslang::glslang-standalone)
    set(GLSLANG_COMPILER glslang::glslang-standalone)
endif()

set(SHADER_INCLUDE ${CMAKE_CURRENT_BINARY_DIR}/include)
set(SHADER_DIR ${SHADER_INCLUDE}/video_core/host_shaders)
set(HOST_SHADERS_INCLUDE ${SHADER_INCLUDE} PARENT_SCOPE)

set(SHADER_FILES "")

function(add_host_shader FILENAME SHADER_NAME)
    set(SOURCE_HEADER_FILE ${SHADER_DIR}/${SHADER_NAME}.h)
    set(DEPFILE ${SOURCE_HEADER_FILE}.d)
    string(TOUPPER ${SHADER_NAME} SYMBOL)
    set(SHADER_DEFINES ${ARGN})
    list(TRANSFORM SHADER_DEFINES PREPEND "-D")
    if (FILENAME MATCHES "\\.glsl$")
        list(PREPEND SHADER_DEFINES -S comp) # the extension does not tell the stage
    endif()
    add_custom_command(
        OUTPUT ${SOURCE_HEADER_FILE}
        COMMAND ${CMAKE_COMMAND} -E make_directory ${SHADER_DIR}
        COMMAND ${GLSLANG_COMPILER} --target-env vulkan1.3
                -o ${SOURCE_HEADER_FILE} --vn ${SYMBOL} --depfile ${DEPFILE}
                ${SHADER_DEFINES} ${CMAKE_CURRENT_SOURCE_DIR}/${FILENAME}
        COMMAND ${CMAKE_COMMAND} "-DHEADER_FILE=${SOURCE_HEADER_FILE}"
                -P ${CMAKE_CURRENT_SOURCE_DIR}/AddShaderHeaderInclude.cmake
        DEPENDS ${GLSLANG_COMPILER} ${CMAKE_CURRENT_SOURCE_DIR}/${FILENAME}
                ${CMAKE_CURRENT_SOURCE_DIR}/AddShaderHeaderInclude.cmake
        DEPFILE ${DEPFILE}
        BYPRODUCTS ${DEPFILE}
        COMMENT "Building host shader ${FILENAME} -> ${SOURCE_HEADER_FILE}"
        VERBATIM
    )
    set(SHADER_HEADERS ${SHADER_HEADERS} ${SOURCE_HEADER_FILE} PARENT_SCOPE)
    set(SHADER_FILES ${SHADER_FILES} ${FILENAME} PARENT_SCOPE)
endfunction()

add_host_shader(color_to_ms_depth.frag color_to_ms_depth_frag)
add_host_shader(ms_image_blit.frag ms_image_blit_frag)
add_host_shader(ms_image_blit.frag ms_image_blit_msaa_frag SRC_MSAA=1)
add_host_shader(fault_buffer_process.comp fault_buffer_process_comp)
add_host_shader(fs_tri.vert fs_tri_vert)
add_host_shader(fsr.comp fsr_easu_comp SAMPLE_EASU=1)
add_host_shader(fsr.comp fsr_rcas_comp SAMPLE_RCAS=1)
add_host_shader(post_process.frag post_process_frag)
add_host_shader(d1_native_check.comp d1_native_check_comp)

foreach(BPP IN ITEMS 8 16 32 64 96 128)
    add_host_shader(tiling.comp tiling_micro_${BPP}_comp BITS_PER_PIXEL=${BPP} IS_MACRO_TILED=0)
    add_host_shader(tiling.comp tiling_macro_${BPP}_comp BITS_PER_PIXEL=${BPP} IS_MACRO_TILED=1)
endforeach()

# AMD FSR 2, with the options host_passes/fsr2_pass.cpp uses (see fsr2_backend.cpp).
set(FSR2_SHADER_DIR ../../../externals/fidelityfx-fsr2/src/ffx-fsr2-api/shaders)
set(FSR2_OPTIONS
    FFX_GPU=1
    FFX_GLSL=1
    FFX_HALF=0
    FFX_FSR2_OPTION_UPSAMPLE_SAMPLERS_USE_DATA_HALF=0
    FFX_FSR2_OPTION_ACCUMULATE_SAMPLERS_USE_DATA_HALF=0
    FFX_FSR2_OPTION_REPROJECT_SAMPLERS_USE_DATA_HALF=1
    FFX_FSR2_OPTION_POSTPROCESSLOCKSTATUS_SAMPLERS_USE_DATA_HALF=0
    FFX_FSR2_OPTION_UPSAMPLE_USE_LANCZOS_TYPE=2
    FFX_FSR2_OPTION_REPROJECT_USE_LANCZOS_TYPE=1
    FFX_FSR2_OPTION_HDR_COLOR_INPUT=0
    FFX_FSR2_OPTION_LOW_RESOLUTION_MOTION_VECTORS=1
    FFX_FSR2_OPTION_JITTERED_MOTION_VECTORS=0
    FFX_FSR2_OPTION_INVERTED_DEPTH=1
)
foreach(PASS IN ITEMS accumulate autogen_reactive compute_luminance_pyramid depth_clip lock rcas
                      reconstruct_previous_depth tcr_autogen)
    add_host_shader(${FSR2_SHADER_DIR}/ffx_fsr2_${PASS}_pass.glsl fsr2_${PASS}_comp
                    ${FSR2_OPTIONS} FFX_FSR2_OPTION_APPLY_SHARPENING=0)
endforeach()
add_host_shader(${FSR2_SHADER_DIR}/ffx_fsr2_accumulate_pass.glsl fsr2_accumulate_sharpen_comp
                ${FSR2_OPTIONS} FFX_FSR2_OPTION_APPLY_SHARPENING=1)
add_host_shader(fsr2_inputs.comp fsr2_inputs_comp)
add_host_shader(fsr2_compose.comp fsr2_compose_comp)

list(REMOVE_DUPLICATES SHADER_FILES)
add_custom_target(host_shaders DEPENDS ${SHADER_HEADERS} SOURCES ${SHADER_FILES})

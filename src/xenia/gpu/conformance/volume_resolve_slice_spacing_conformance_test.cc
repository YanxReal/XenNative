/**
 ******************************************************************************
 * Xenia : Xbox 360 Emulator Research Project                                 *
 ******************************************************************************
 * Copyright 2026 Ben Vanik. All rights reserved.                             *
 * Released under the BSD license - see LICENSE in the root for more details. *
 ******************************************************************************
 */

// Gate for the volume-resolve slice-spacing port: for
// array (volume) destinations the slice spacing must come from
// RB_COPY_SURFACE_SLICE / copy_dest_pitch (D3D writes pitch * level height
// there), not from RB_COPY_DEST_PITCH::copy_dest_height, which instead
// includes the top of the source rectangle. copy_dest_height stays the
// fallback for anything that doesn't write the slice register, and non-array
// destinations ignore the slice register. The rule is pure register math, so
// it is enumerated here via the real GetResolveInfo instead of needing a
// live volume-resolve title.

#include <cstdint>

#include "third_party/catch/include/catch.hpp"
#include "xenia/gpu/conformance/test_shared_physical_memory.h"
#include "xenia/gpu/draw_util.h"
#include "xenia/gpu/register_file.h"
#include "xenia/gpu/registers.h"
#include "xenia/gpu/trace_writer.h"
#include "xenia/gpu/xenos.h"
#include "xenia/memory.h"

namespace xe {
namespace gpu {
namespace test {

namespace {

// Guest-physical address (bytes) of the resolve rectangle vertices, and the
// fetch-constant dword address pointing at it.
constexpr uint32_t kVertexBytes = 0x10000;
constexpr uint32_t kVertexDwords = kVertexBytes / 4;

void WriteResolveRectangle(Memory& memory) {
  // Triangle covering guest pixels [0, 256) x [0, 256). Vertices carry the
  // usual -0.5 offset; PA_SU_VTX_CNTL::pix_center stays kD3DZero so
  // GetResolveInfo adds 0.5 back before the fixed-point conversion.
  float* vertices = memory.TranslatePhysical<float*>(kVertexBytes);
  vertices[0] = -0.5f;
  vertices[1] = -0.5f;
  vertices[2] = 255.5f;
  vertices[3] = -0.5f;
  vertices[4] = -0.5f;
  vertices[5] = 255.5f;
}

void SetupVolumeResolveRegisters(RegisterFile& regs, bool copy_dest_array,
                                 uint32_t copy_dest_pitch,
                                 uint32_t copy_dest_height,
                                 uint32_t copy_surface_slice) {
  // Vertex fetch 0: 3 vertices x 2 floats, no endian swap.
  regs.values[XE_GPU_REG_SHADER_CONSTANT_FETCH_00_0] =
      (kVertexDwords << 2) | uint32_t(xenos::FetchConstantType::kVertex);
  regs.values[XE_GPU_REG_SHADER_CONSTANT_FETCH_00_0 + 1] =
      (6 << 2) | uint32_t(xenos::Endian::kNone);

  // Wide-open scissor with the window offset disabled.
  reg::PA_SC_WINDOW_SCISSOR_TL window_tl;
  window_tl.value = 0;
  window_tl.window_offset_disable = 1;
  regs.values[XE_GPU_REG_PA_SC_WINDOW_SCISSOR_TL] = window_tl.value;
  reg::PA_SC_WINDOW_SCISSOR_BR window_br;
  window_br.value = 0;
  window_br.br_x = 8192;
  window_br.br_y = 8192;
  regs.values[XE_GPU_REG_PA_SC_WINDOW_SCISSOR_BR] = window_br.value;
  reg::PA_SC_SCREEN_SCISSOR_BR screen_br;
  screen_br.value = 0;
  screen_br.br_x = 8192;
  screen_br.br_y = 8192;
  regs.values[XE_GPU_REG_PA_SC_SCREEN_SCISSOR_BR] = screen_br.value;

  // 512-pixel 1x color surface; RB_COLOR_INFO rt0 stays zero
  // (k_8_8_8_8 at tile 0).
  reg::RB_SURFACE_INFO surface_info;
  surface_info.value = 0;
  surface_info.surface_pitch = 512;
  surface_info.msaa_samples = xenos::MsaaSamples::k1X;
  regs.values[XE_GPU_REG_RB_SURFACE_INFO] = surface_info.value;

  // Raw color copy to an 8_8_8_8 destination.
  reg::RB_COPY_DEST_INFO dest_info;
  dest_info.value = 0;
  dest_info.copy_dest_array = copy_dest_array ? 1 : 0;
  dest_info.copy_dest_slice = 0;
  dest_info.copy_dest_format = xenos::ColorFormat::k_8_8_8_8;
  regs.values[XE_GPU_REG_RB_COPY_DEST_INFO] = dest_info.value;

  reg::RB_COPY_DEST_PITCH dest_pitch;
  dest_pitch.value = 0;
  dest_pitch.copy_dest_pitch = copy_dest_pitch;
  dest_pitch.copy_dest_height = copy_dest_height;
  regs.values[XE_GPU_REG_RB_COPY_DEST_PITCH] = dest_pitch.value;

  regs.values[XE_GPU_REG_RB_COPY_SURFACE_SLICE] = copy_surface_slice;
}

uint32_t GetResolveHeightDiv32(RegisterFile& regs, Memory& memory,
                               TraceWriter& trace_writer) {
  draw_util::ResolveInfo info;
  REQUIRE(draw_util::GetResolveInfo(regs, memory, trace_writer,
                                    /*draw_resolution_scale_x=*/1,
                                    /*draw_resolution_scale_y=*/1,
                                    /*fixed_rg16_truncated_to_minus_1_to_1=*/
                                    false,
                                    /*fixed_rgba16_truncated_to_minus_1_to_1=*/
                                    false,
                                    info));
  return info.copy_dest_coordinate_info.height_aligned_div_32;
}

TEST_CASE("VolumeResolveUsesSurfaceSliceForSliceSpacing", "[gpu][resolve]") {
  Memory* memory = conformance::TestPhysicalMemory();
  REQUIRE(memory != nullptr);
  WriteResolveRectangle(*memory);
  TraceWriter trace_writer(memory->TranslatePhysical<uint8_t*>(kVertexBytes));

  // D3D writes pitch (64 blocks) * level height (64) to
  // RB_COPY_SURFACE_SLICE. copy_dest_height carries 192 (level height 256
  // minus the source rectangle top), which must NOT be used here:
  // align(64, 32) / 32 == 2, while the fallback would give 192 / 32 == 6.
  {
    RegisterFile regs;
    SetupVolumeResolveRegisters(regs, /*copy_dest_array=*/true,
                                /*copy_dest_pitch=*/64,
                                /*copy_dest_height=*/192,
                                /*copy_surface_slice=*/64 * 64);
    CHECK(GetResolveHeightDiv32(regs, *memory, trace_writer) == 2);
  }

  // Without the slice register the height falls back to copy_dest_height.
  {
    RegisterFile regs;
    SetupVolumeResolveRegisters(regs, /*copy_dest_array=*/true,
                                /*copy_dest_pitch=*/64,
                                /*copy_dest_height=*/192,
                                /*copy_surface_slice=*/0);
    CHECK(GetResolveHeightDiv32(regs, *memory, trace_writer) == 6);
  }

  // Non-array destinations ignore RB_COPY_SURFACE_SLICE entirely.
  {
    RegisterFile regs;
    SetupVolumeResolveRegisters(regs, /*copy_dest_array=*/false,
                                /*copy_dest_pitch=*/64,
                                /*copy_dest_height=*/192,
                                /*copy_surface_slice=*/64 * 64);
    CHECK(GetResolveHeightDiv32(regs, *memory, trace_writer) == 6);
  }
}

}  // namespace
}  // namespace test
}  // namespace gpu
}  // namespace xe

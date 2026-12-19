/**
 ******************************************************************************
 * Xenia : Xbox 360 Emulator Research Project                                 *
 ******************************************************************************
 * Copyright 2026 Ben Vanik. All rights reserved.                             *
 * Released under the BSD license - see LICENSE in the root for more details. *
 ******************************************************************************
 */

#include "xenia/kernel/util/shim_utils.h"

#include "third_party/catch/include/catch.hpp"
#include "xenia/cpu/ppc/ppc_context.h"

namespace xe {
namespace kernel {
namespace test {

TEST_CASE("qword_result_t stores all 64 bits", "[shim]") {
  cpu::ppc::PPCContext context = {};
  shim::ResultBase<uint64_t> result(uint64_t(0x1122334455667788ull));

  result.Store(&context);

  REQUIRE(context.r[3] == 0x1122334455667788ull);
}

TEST_CASE("dword_result_t sign-extends the 32-bit result", "[shim]") {
  cpu::ppc::PPCContext context = {};
  shim::ResultBase<uint32_t> result(uint32_t(0x80000000u));

  result.Store(&context);

  REQUIRE(context.r[3] == 0xFFFFFFFF80000000ull);
}

}  // namespace test
}  // namespace kernel
}  // namespace xe

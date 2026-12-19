/**
 ******************************************************************************
 * Xenia : Xbox 360 Emulator Research Project                                 *
 ******************************************************************************
 * Copyright 2026 Ben Vanik. All rights reserved.                             *
 * Released under the BSD license - see LICENSE in the root for more details. *
 ******************************************************************************
 */

// Gate for the reference PM4_EVENT_WRITE_CFL port: the cache flush
// done event carries the same initiator/address/value fence-write layout as
// PM4_EVENT_WRITE_SHD. Before the port the disassembler dropped the packet as
// unknown, discarding the rest of the indirect buffer with the fence write
// (hang). The rule is pure packet decoding, so it is enumerated here instead
// of needing a live title: CFL must disassemble to exactly one kEventWriteSHD
// action with the payload words verbatim, and SHD keeps its existing shape.

#include <cstdint>
#include <cstring>
#include <string>
#include <vector>

#include "third_party/catch/include/catch.hpp"
#include "xenia/base/byte_order.h"
#include "xenia/base/memory.h"
#include "xenia/gpu/packet_disassembler.h"
#include "xenia/gpu/xenos.h"

namespace xe {
namespace gpu {
namespace test {

namespace {

// A type-3 packet in guest (big-endian) byte order: header word followed by
// `count` payload words.
std::vector<uint8_t> MakeType3Packet(uint32_t opcode,
                                     std::initializer_list<uint32_t> payload) {
  uint32_t count = uint32_t(payload.size());
  std::vector<uint8_t> bytes((1 + count) * 4);
  uint32_t header =
      (uint32_t(3) << 30) | ((count - 1) << 16) | ((opcode & 0x7F) << 8);
  uint32_t* words = reinterpret_cast<uint32_t*>(bytes.data());
  words[0] = xe::byte_swap(header);
  size_t i = 1;
  for (uint32_t word : payload) {
    words[i++] = xe::byte_swap(word);
  }
  return bytes;
}

void CheckFenceWriteShape(const PacketInfo& info, const char* expected_name,
                          uint32_t initiator, uint32_t address,
                          uint32_t value) {
  REQUIRE(info.type_info != nullptr);
  CHECK(std::string(info.type_info->name) == expected_name);
  REQUIRE(info.actions.size() == 1);
  const PacketAction& action = info.actions[0];
  CHECK(action.type == PacketAction::Type::kEventWriteSHD);
  CHECK(action.event_write_shd.initiator == initiator);
  CHECK(action.event_write_shd.address == address);
  CHECK(action.event_write_shd.value == value);
}

TEST_CASE("EventWriteCflDisassemblesAsShdFenceWrite", "[gpu][pm4]") {
  constexpr uint32_t kInitiator = 0x00001234;
  constexpr uint32_t kAddress = 0x7FC00000;
  constexpr uint32_t kValue = 0x0000002A;

  // The CFL opcode is distinct from SHD but shares its payload layout.
  CHECK(uint32_t(xenos::PM4_EVENT_WRITE_CFL) !=
        uint32_t(xenos::PM4_EVENT_WRITE_SHD));

  std::vector<uint8_t> bytes = MakeType3Packet(
      uint32_t(xenos::PM4_EVENT_WRITE_CFL), {kInitiator, kAddress, kValue});
  uint32_t packet = xe::load_and_swap<uint32_t>(bytes.data());
  PacketInfo info = {};
  REQUIRE(PacketDisassembler::DisasmPacketType3(bytes.data(), packet, &info));
  CheckFenceWriteShape(info, "PM4_EVENT_WRITE_CFL", kInitiator, kAddress,
                       kValue);
}

TEST_CASE("EventWriteShdShapeUnchanged", "[gpu][pm4]") {
  constexpr uint32_t kInitiator = 0x00005678;
  constexpr uint32_t kAddress = 0x01000000;
  constexpr uint32_t kValue = 0x00000001;

  std::vector<uint8_t> bytes = MakeType3Packet(
      uint32_t(xenos::PM4_EVENT_WRITE_SHD), {kInitiator, kAddress, kValue});
  uint32_t packet = xe::load_and_swap<uint32_t>(bytes.data());
  PacketInfo info = {};
  REQUIRE(PacketDisassembler::DisasmPacketType3(bytes.data(), packet, &info));
  CheckFenceWriteShape(info, "PM4_EVENT_WRITE_SHD", kInitiator, kAddress,
                       kValue);
}

}  // namespace
}  // namespace test
}  // namespace gpu
}  // namespace xe

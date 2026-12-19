/**
 ******************************************************************************
 * Xenia : Xbox 360 Emulator Research Project                                 *
 ******************************************************************************
 * Copyright 2026 Ben Vanik. All rights reserved.                             *
 * Released under the BSD license - see LICENSE in the root for more details. *
 ******************************************************************************
 */

#include <memory>

#include "third_party/catch/include/catch.hpp"
#include "xenia/hid/input_system.h"

namespace xe::hid {
namespace {

class SlotProbeDriver final : public InputDriver {
 public:
  SlotProbeDriver() : InputDriver(nullptr, 0) {}

  X_STATUS Setup() override { return X_STATUS_SUCCESS; }

  X_RESULT GetCapabilities(uint32_t user_index, uint32_t,
                           X_INPUT_CAPABILITIES* out_caps) override {
    if (!RespondsTo(user_index)) {
      return X_ERROR_DEVICE_NOT_CONNECTED;
    }
    *out_caps = {};
    out_caps->gamepad.buttons = caps_buttons;
    return X_ERROR_SUCCESS;
  }

  X_RESULT GetState(uint32_t user_index, X_INPUT_STATE* out_state) override {
    if (!RespondsTo(user_index)) {
      return X_ERROR_DEVICE_NOT_CONNECTED;
    }
    *out_state = {};
    out_state->gamepad.buttons = buttons;
    return X_ERROR_SUCCESS;
  }

  X_RESULT SetState(uint32_t user_index,
                    X_INPUT_VIBRATION* vibration) override {
    if (!RespondsTo(user_index)) {
      return X_ERROR_DEVICE_NOT_CONNECTED;
    }
    ++set_calls;
    last_left = vibration->left_motor_speed;
    return X_ERROR_SUCCESS;
  }

  X_RESULT GetKeystroke(uint32_t user_index, uint32_t,
                        X_INPUT_KEYSTROKE* out_keystroke) override {
    if (!RespondsTo(user_index)) {
      return X_ERROR_DEVICE_NOT_CONNECTED;
    }
    if (stroke_empty) {
      return X_ERROR_EMPTY;
    }
    *out_keystroke = {};
    out_keystroke->virtual_key = stroke_key;
    return X_ERROR_SUCCESS;
  }

  InputType GetInputType() const override { return InputType::Controller; }

  bool OwnsControllerSlot(uint32_t user_index) const override {
    return owns_slot >= 0 && static_cast<int>(user_index) == owns_slot;
  }

  bool RespondsTo(uint32_t user_index) const {
    return only_slot < 0 || static_cast<int>(user_index) == only_slot;
  }

  uint16_t caps_buttons = 0;
  uint16_t buttons = 0;
  uint16_t stroke_key = 2200;  // VK_PAD_A
  uint16_t stroke_key_alt = 2201;
  bool stroke_empty = false;
  int owns_slot = -1;
  int only_slot = -1;
  size_t set_calls = 0;
  uint16_t last_left = 0;
};

TEST_CASE("a slot owner overrides the physical controller in that slot",
          "[hid][slot-owner]") {
  InputSystem input(nullptr);
  auto controller = std::make_unique<SlotProbeDriver>();
  controller->caps_buttons = 0x1000;
  controller->buttons = 0x1000;
  controller->stroke_key = controller->stroke_key_alt;
  auto* controller_probe = controller.get();
  input.AddDriver(std::move(controller));
  auto owner = std::make_unique<SlotProbeDriver>();
  owner->caps_buttons = 0x2000;
  owner->buttons = 0x2000;
  owner->stroke_key = 2200;
  owner->only_slot = 0;
  auto* owner_probe = owner.get();
  input.AddDriver(std::move(owner));

  // Without ownership the controller answers first, as before.
  X_INPUT_STATE state = {};
  REQUIRE(input.GetState(0, X_INPUT_FLAG_GAMEPAD, &state) == X_ERROR_SUCCESS);
  REQUIRE(state.gamepad.buttons == 0x1000);
  X_INPUT_CAPABILITIES caps = {};
  REQUIRE(input.GetCapabilities(0, X_INPUT_FLAG_GAMEPAD, &caps) ==
          X_ERROR_SUCCESS);
  REQUIRE(caps.gamepad.buttons == 0x1000);
  X_INPUT_KEYSTROKE stroke = {};
  REQUIRE(input.GetKeystroke(0, X_INPUT_FLAG_GAMEPAD, &stroke) ==
          X_ERROR_SUCCESS);
  REQUIRE(stroke.virtual_key == 2201);
  X_INPUT_VIBRATION vibration = {};
  vibration.left_motor_speed = 0x4000;
  REQUIRE(input.SetState(0, &vibration) == X_ERROR_SUCCESS);
  REQUIRE(controller_probe->set_calls == 1);
  REQUIRE(owner_probe->set_calls == 0);

  // Keyboard On owns slot 0: state, capabilities, strokes and vibration all
  // resolve to the owner even though the controller is still in the slot.
  owner_probe->owns_slot = 0;
  REQUIRE(input.GetState(0, X_INPUT_FLAG_GAMEPAD, &state) == X_ERROR_SUCCESS);
  REQUIRE(state.gamepad.buttons == 0x2000);
  caps = {};
  REQUIRE(input.GetCapabilities(0, X_INPUT_FLAG_GAMEPAD, &caps) ==
          X_ERROR_SUCCESS);
  REQUIRE(caps.gamepad.buttons == 0x2000);
  stroke = {};
  REQUIRE(input.GetKeystroke(0, X_INPUT_FLAG_GAMEPAD, &stroke) ==
          X_ERROR_SUCCESS);
  REQUIRE(stroke.virtual_key == 2200);
  REQUIRE(input.SetState(0, &vibration) == X_ERROR_SUCCESS);
  REQUIRE(controller_probe->set_calls == 1);
  REQUIRE(owner_probe->set_calls == 1);
  REQUIRE(owner_probe->last_left == 0x4000);

  // An empty owner still hides the shadowed controller's strokes.
  owner_probe->stroke_empty = true;
  stroke = {};
  REQUIRE(input.GetKeystroke(0, X_INPUT_FLAG_GAMEPAD, &stroke) ==
          X_ERROR_EMPTY);

  // Other slots keep using their controllers.
  REQUIRE(input.GetState(1, X_INPUT_FLAG_GAMEPAD, &state) == X_ERROR_SUCCESS);
  REQUIRE(state.gamepad.buttons == 0x1000);

  // Turning the owner off gives the slot back to the controller.
  owner_probe->owns_slot = -1;
  REQUIRE(input.GetState(0, X_INPUT_FLAG_GAMEPAD, &state) == X_ERROR_SUCCESS);
  REQUIRE(state.gamepad.buttons == 0x1000);
}

}  // namespace
}  // namespace xe::hid

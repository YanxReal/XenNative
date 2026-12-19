xe_test_suite(xenia-gpu-tests ${CMAKE_CURRENT_SOURCE_DIR}
  # The GPU library references kernel types (UserSetting through the emulator
  # and command processor globals); the app links both, but this suite did not.
  LINKS fmt xenia-base xenia-core xenia-gpu xenia-ui xenia-kernel xenia-patcher
        imgui
)

# src/xenia/app/CMakeLists.txt - Main XenNative executable.

add_executable(xenia-app)

set_target_properties(xenia-app PROPERTIES OUTPUT_NAME "XenNative")

# Main source
target_sources(xenia-app PRIVATE
  ${CMAKE_CURRENT_SOURCE_DIR}/xenia_main.cc
)

# Other app sources (emulator_window, profile_dialogs, etc.)
xe_platform_sources(xenia-app ${CMAKE_CURRENT_SOURCE_DIR})

# Platform-specific entry points
if(APPLE)
  # macOS: Cocoa entry (windowed_app_main_mac.cc), not the GTK-coupled posix
  # files.
  target_sources(xenia-app PRIVATE
    ${PROJECT_SOURCE_DIR}/src/xenia/base/main_init_mac.cc
    ${PROJECT_SOURCE_DIR}/src/xenia/ui/windowed_app_main_mac.cc
  )
else()
  target_sources(xenia-app PRIVATE
    ${PROJECT_SOURCE_DIR}/src/xenia/base/main_init_posix.cc
    ${PROJECT_SOURCE_DIR}/src/xenia/ui/windowed_app_main_posix.cc
  )
endif()

target_compile_definitions(xenia-app PRIVATE
  XBYAK_NO_OP_NAMES
  XBYAK_ENABLE_OMITTED_OPERAND
)

# Core libraries (all platforms)
target_link_libraries(xenia-app PRIVATE
  xenia-apu
  xenia-apu-nop
  xenia-base
  xenia-core
  xenia-cpu
  xenia-gpu
  xenia-gpu-null
  xenia-hid
  xenia-hid-nop
  xenia-hid-scripted
  xenia-kernel
  xenia-patcher
  xenia-ui
  xenia-vfs
  # Third-party
  aes_128
  capstone
  fmt
  dxbc
  imgui
  libavcodec
  libavutil
  mspack
  snappy
  xxhash
)

# Native Metal backend (Apple only, default ON via XENIA_GPU_METAL).
if(APPLE AND XENIA_GPU_METAL)
  target_link_libraries(xenia-app PRIVATE xenia-gpu-metal-backend)
endif()

# Non-Android specific
target_link_libraries(xenia-app PRIVATE
  xenia-app-discord
  xenia-debug-ui
)
# SDL audio/input. On macOS SDL3 is built from the vendored submodule, so the
# app links the SDL modules on all desktop platforms (audio is registered;
# SDL HID remains unregistered on macOS until input is wired separately).
target_link_libraries(xenia-app PRIVATE
  xenia-apu-sdl
  xenia-helper-sdl
  xenia-hid-sdl
  xenia-hid-keyboard
)

# Apple silicon CPU backend
target_link_libraries(xenia-app PRIVATE xenia-cpu-backend-a64)

# Native macOS CoreAudio backend (PCM 5.1, AC-3 passthrough, speaker test).
if(APPLE)
  target_link_libraries(xenia-app PRIVATE xenia-apu-coreaudio)
endif()

# Platform-specific libraries
if(CMAKE_SYSTEM_NAME STREQUAL "Linux")
  target_link_libraries(xenia-app PRIVATE
    xenia-apu-alsa
    X11
    xcb
    X11-xcb
    SDL2
  )
endif()

xe_target_defaults(xenia-app)

if(APPLE)
  # The JIT executes generated code from a private MAP_JIT region (see
  # CodeCacheBase::Initialize); macOS only permits executing such memory when
  # the binary is codesigned with the JIT entitlements. Ad-hoc sign every build
  # so the code cache is executable (without this the guest faults with
  # EXC_BAD_ACCESS code=2 on its first generated instruction).
  add_custom_command(TARGET xenia-app POST_BUILD
    COMMAND codesign -s - --entitlements
            ${CMAKE_CURRENT_SOURCE_DIR}/xenia.entitlements --force
            $<TARGET_FILE:xenia-app>
    COMMENT "Ad-hoc signing XenNative with JIT entitlements"
  )
endif()

# Built-in per-title configs (docs/game_configs/<title id>.config.toml) are
# read from game_configs/ beside the binary (config::LoadGameConfig); the
# bundle packager copies the same folder into Contents/Resources. A target of
# its own that runs on every build, like the blades below: a new or edited
# config alone does not relink the binary, so a POST_BUILD step skipped it.
add_custom_target(xenia-app-game-configs ALL
  COMMAND ${CMAKE_COMMAND} -E remove_directory "$<TARGET_FILE_DIR:xenia-app>/game_configs"
  COMMAND ${CMAKE_COMMAND} -E copy_directory "${CMAKE_SOURCE_DIR}/docs/game_configs" "$<TARGET_FILE_DIR:xenia-app>/game_configs"
  COMMENT "Copying built-in per-title configs")
add_dependencies(xenia-app xenia-app-game-configs)

# Built-in game patches (docs/game_patches/*.patch.toml), read by PatchDB from
# game_patches/ beside the binary or Contents/Resources/game_patches/ ahead of
# the storage root's patches/ folder.
add_custom_target(xenia-app-game-patches ALL
  COMMAND ${CMAKE_COMMAND} -E remove_directory "$<TARGET_FILE_DIR:xenia-app>/game_patches"
  COMMAND ${CMAKE_COMMAND} -E copy_directory "${CMAKE_SOURCE_DIR}/docs/game_patches" "$<TARGET_FILE_DIR:xenia-app>/game_patches"
  COMMENT "Copying built-in game patches")
add_dependencies(xenia-app xenia-app-game-patches)

# The Preferences blades (blades_model.cc reads and writes JSON; the overlay
# hosts the page in WebKit).
target_include_directories(xenia-app PRIVATE
  ${PROJECT_SOURCE_DIR}/third_party/rapidjson/include)
if(APPLE)
  target_link_libraries(xenia-app PRIVATE "-framework WebKit"
                                          "-framework GameController")
  # The page is built from src/xenia/app/blades_ui (pnpm run build) into its
  # dist/, which is checked in so building the app needs no Node. It is read
  # from blades/ beside the binary; the bundle packager copies the same folder
  # into Contents/Resources.
  # A target of its own that runs on every build: a rebuilt page alone does
  # not relink the binary, so a POST_BUILD step would leave the old page.
  # Beside it, the third-party notices the page shows under About >
  # Acknowledgements (docs/acknowledgements/manifest.json). Lenient here: a
  # development build may lack Sparkle; package_mac.sh collects them strictly.
  add_custom_target(xenia-app-blades ALL
    COMMAND ${CMAKE_COMMAND} -E remove_directory "$<TARGET_FILE_DIR:xenia-app>/blades"
    COMMAND ${CMAKE_COMMAND} -E copy_directory "${CMAKE_CURRENT_SOURCE_DIR}/blades_ui/dist" "$<TARGET_FILE_DIR:xenia-app>/blades"
    # The menus' and dialogs' <code>.lproj tables (blades_ui/tools/native-strings.mjs),
    # beside the binary, where an unbundled binary's main bundle looks.
    COMMAND ${CMAKE_COMMAND} -E copy_directory "${CMAKE_CURRENT_SOURCE_DIR}/localization" "$<TARGET_FILE_DIR:xenia-app>"
    COMMAND "${Python3_EXECUTABLE}" "${PROJECT_SOURCE_DIR}/tools/build/collect_licenses.py"
            --out "$<TARGET_FILE_DIR:xenia-app>/blades/acknowledgements.json"
            --sparkle-dir "${PROJECT_BINARY_DIR}/sparkle/Sparkle-2.10.0/x"
    COMMENT "Copying the Preferences blades")
  add_dependencies(xenia-app xenia-app-blades)
endif()

# Storage and save migration (storage_migration_mac.cc).
if(APPLE AND XENIA_BUILD_TESTS)
  set(CMAKE_FOLDER "tests")
  add_subdirectory(testing)
endif()

add_library(xenia-gpu STATIC)
xe_platform_sources(xenia-gpu ${CMAKE_CURRENT_SOURCE_DIR})
target_link_libraries(xenia-gpu PUBLIC d3d11-tessellator dxbc fmt snappy xxhash xenia-base xenia-ui)
xe_target_defaults(xenia-gpu)

if(XENIA_BUILD_TESTS)
  set(CMAKE_FOLDER "tests")
  add_subdirectory(testing)
  # Metal conformance ladder (Level 0: lean CPU format/address oracles).
  add_subdirectory(conformance)
endif()

# Native Metal backend (Apple only, default ON).
if(APPLE AND XENIA_GPU_METAL)
  add_subdirectory(metal)
  add_subdirectory(benchmarks)
endif()

if(XENIA_BUILD_MISC)
  # Shader compiler tool
  add_executable(xenia-gpu-shader-compiler
    ${CMAKE_CURRENT_SOURCE_DIR}/shader_compiler_main.cc
  )
  target_sources(xenia-gpu-shader-compiler PRIVATE
    ${PROJECT_SOURCE_DIR}/src/xenia/base/console_app_main_posix.cc)
  target_link_libraries(xenia-gpu-shader-compiler PRIVATE
    dxbc fmt snappy xenia-base xenia-gpu xenia-ui
  )
  xe_target_defaults(xenia-gpu-shader-compiler)
endif()

# Discord Social SDK (optional Discord Rich Presence).
#
# The SDK binaries are closed-source, distributed by Discord through its
# Developer Portal under the Discord Social SDK Terms, and cannot be
# redistributed in this repository. The emulator builds and packages normally
# without them; only Discord Rich Presence is left out.
#
# To enable Rich Presence in a local build, obtain the Social SDK yourself from
# Discord (using your own Discord developer account) and put the extracted
# `discord_social_sdk` folder here (gitignored):
#
#   third_party/discord_social_sdk/
#     include/discordpp.h
#     lib/release/libdiscord_partner_sdk.dylib
#
# Or pass -DXENNATIVE_DISCORD_SOCIAL_SDK_DIR=/path/to/discord_social_sdk.
set(XENNATIVE_DISCORD_SOCIAL_SDK_DIR
    "${PROJECT_SOURCE_DIR}/third_party/discord_social_sdk"
    CACHE PATH "Optional Discord Social SDK root directory")
set(DISCORD_SOCIAL_SDK_INCLUDE_DIR
    "${XENNATIVE_DISCORD_SOCIAL_SDK_DIR}/include")
set(DISCORD_SOCIAL_SDK_LIBRARY
    "${XENNATIVE_DISCORD_SOCIAL_SDK_DIR}/lib/release/libdiscord_partner_sdk.dylib")

set(XENNATIVE_HAS_DISCORD_SOCIAL_SDK FALSE)
if(EXISTS "${DISCORD_SOCIAL_SDK_INCLUDE_DIR}/discordpp.h" AND
   EXISTS "${DISCORD_SOCIAL_SDK_LIBRARY}")
  set(XENNATIVE_HAS_DISCORD_SOCIAL_SDK TRUE)
  message(STATUS "Discord Social SDK found: ${XENNATIVE_DISCORD_SOCIAL_SDK_DIR} "
                 "(Discord Rich Presence enabled)")
else()
  message(STATUS "Discord Social SDK not found in "
                 "${XENNATIVE_DISCORD_SOCIAL_SDK_DIR}; building without "
                 "Discord Rich Presence (use your own copy from Discord's "
                 "Developer Portal to enable it).")
endif()

add_library(xenia-app-discord STATIC
  ${CMAKE_CURRENT_SOURCE_DIR}/discord_presence.cc
  ${CMAKE_CURRENT_SOURCE_DIR}/discord_presence.h
)

if(XENNATIVE_HAS_DISCORD_SOCIAL_SDK)
  target_compile_definitions(xenia-app-discord PRIVATE
    XENNATIVE_HAS_DISCORD_SOCIAL_SDK=1
  )
  target_include_directories(xenia-app-discord PRIVATE
    ${DISCORD_SOCIAL_SDK_INCLUDE_DIR}
  )
  target_link_libraries(xenia-app-discord PUBLIC
    ${DISCORD_SOCIAL_SDK_LIBRARY}
  )
endif()

xe_target_defaults(xenia-app-discord)

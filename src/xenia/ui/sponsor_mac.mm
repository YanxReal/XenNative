/**
 ******************************************************************************
 * Xenia : Xbox 360 Emulator Research Project                                 *
 ******************************************************************************
 * Copyright 2026 Xenia Canary. All rights reserved.                          *
 * Released under the BSD license - see LICENSE in the root for more details. *
 ******************************************************************************
 */

#include "xenia/ui/sponsor_mac.h"
#include "xenia/ui/patreon_callback_html.h"

#import <AppKit/AppKit.h>
#import <IOKit/IOKitLib.h>
#import <Security/Security.h>

#include <CommonCrypto/CommonCryptor.h>
#include <CommonCrypto/CommonHMAC.h>
#include <arpa/inet.h>
#include <fcntl.h>
#include <netinet/in.h>
#include <poll.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <unistd.h>

#include <cerrno>
#include <cstdlib>
#include <cstring>
#include <filesystem>
#include <string>
#include <vector>

#include "xenia/base/filesystem.h"
#include "xenia/base/logging.h"

// The OAuth client IDs are public identifiers, not secrets. Neither app stores
// an app secret: GitHub uses the device flow and Patreon uses PKCE.
static NSString* const kGitHubClientID = @"Ov23li1Y35Qa3L3x6dPw";
static NSString* const kGitHubSponsorLogin = @"YanxReal";
static NSString* const kGitHubSessionProvider = @"github";

static NSString* const kPatreonClientID =
    @"EsToygGO1VF7-5uOtasQJWWRDxZeUh2ondzicAidaOLtL87V_z4wO-WL_QE90e18";
static NSString* const kPatreonCampaignID = @"17334694";
static NSString* const kPatreonCreatorUserID = @"236293120";
static NSString* const kPatreonCreatorVanity = @"YanxReal";
static NSString* const kPatreonSessionProvider = @"patreon";
static const uint16_t kPatreonCallbackPort = 27487;
static NSString* const kPatreonRedirectURI =
    @"http://127.0.0.1:27487/patreon/callback";
static NSString* const kPatreonAuthorizeURL =
    @"https://www.patreon.com/oauth2/authorize";
static NSString* const kPatreonTokenURL =
    @"https://www.patreon.com/api/oauth2/token";
static NSString* const kPatreonIdentityURL =
    @"https://www.patreon.com/api/oauth2/v2/identity"
    @"?include=memberships.campaign%2Cmemberships.currently_entitled_tiers"
    @"&fields%5Buser%5D=full_name%2Cvanity"
    @"&fields%5Bmember%5D=patron_status%2Ccurrently_entitled_amount_cents"
    @"%2Clast_charge_status"
    @"&fields%5Bcampaign%5D=vanity"
    @"&fields%5Btier%5D=title%2Camount_cents";
static NSString* const kUserAgent =
    @"XenNative/1.0 (macOS sponsor verification)";

struct ProviderState {
  bool pending = false;
  bool validating = false;
  bool signed_in = false;
  bool active = false;
  std::string login;
  std::string user_code;
  std::string error;
};

typedef NS_ENUM(NSInteger, SponsorFetchStatus) {
  SponsorFetchOk = 0,
  SponsorFetchTransient = 1,
  SponsorFetchAuthError = 2,
  SponsorFetchError = 3,
};

static ProviderState github_state;
static ProviderState patreon_state;
static bool sponsor_started = false;
static bool appearance_active = false;
static uint64_t sponsor_version = 1;

// GitHub session.
static NSString* github_access_token = nil;
static NSString* github_refresh_token = nil;
static NSTimeInterval github_expires_at = 0;
static uint64_t github_generation = 0;
static NSString* github_device_code = nil;
static NSTimeInterval github_poll_interval = 5.0;
static NSTimer* github_poll_timer = nil;

// Patreon session and OAuth callback server.
static NSString* patreon_access_token = nil;
static NSString* patreon_refresh_token = nil;
static NSTimeInterval patreon_expires_at = 0;
static uint64_t patreon_generation = 0;
static NSString* patreon_pkce_verifier = nil;
static NSString* patreon_oauth_state = nil;
static int patreon_listen_fd = -1;
static int patreon_client_fd = -1;
static NSMutableData* patreon_request_data = nil;
static NSTimer* patreon_poll_timer = nil;
static NSTimer* patreon_timeout_timer = nil;

static void NotifySponsorStateChanged() { ++sponsor_version; }

static std::string ToStdString(NSString* string) {
  return string.UTF8String ? std::string(string.UTF8String) : std::string();
}

static void ShowSponsorAlert(NSString* title, NSString* message) {
  NSAlert* alert = [[NSAlert alloc] init];
  alert.messageText = title ?: @"XenNative";
  alert.informativeText = message ?: @"";
  [alert addButtonWithTitle:@"OK"];
  [alert runModal];
}

static bool SponsorIsActiveInternal() {
  return github_state.active || patreon_state.active;
}

// ---------------------------------------------------------------------------
// Sponsor sessions: encrypted files.
// ---------------------------------------------------------------------------

static const uint8_t kSponsorSessionPepperA[32] = {
    0xba, 0x8c, 0x2d, 0xfd, 0x7d, 0x1f, 0xee, 0xbd,
    0x3d, 0xdb, 0x38, 0x44, 0xcb, 0xd2, 0x92, 0x11,
    0xa9, 0xd7, 0x86, 0xc0, 0xb8, 0xf5, 0xbf, 0x10,
    0x5c, 0x16, 0x3e, 0xb1, 0xa2, 0x9c, 0x21, 0xed,
};
static const uint8_t kSponsorSessionPepperB[32] = {
    0x1c, 0xfb, 0xf3, 0xe0, 0xfa, 0x3b, 0x91, 0x69,
    0x07, 0xf8, 0x6c, 0x8e, 0xbf, 0x56, 0xd4, 0x16,
    0x56, 0x5c, 0x6e, 0xf9, 0xaf, 0xb6, 0x35, 0x77,
    0x23, 0xee, 0x9f, 0x66, 0x0f, 0xb3, 0x65, 0xf6,
};

static const uint32_t kSponsorSessionVersion = 1;
static const size_t kSponsorSessionSaltSize = 32;
static const size_t kSponsorSessionIVSize = kCCBlockSizeAES128;
static const size_t kSponsorSessionMacSize = CC_SHA256_DIGEST_LENGTH;
static const size_t kSponsorSessionHeaderSize =
    4 + 4 + kSponsorSessionSaltSize + kSponsorSessionIVSize;

static std::filesystem::path SponsorSessionPath(NSString* provider) {
  const std::string name =
      provider.UTF8String ? std::string(provider.UTF8String) : std::string();
  return xe::filesystem::GetMacStorageFolder() / "sponsor" / (name + ".xnss");
}

static void EnsureSponsorDir(const std::filesystem::path& dir) {
  std::error_code ec;
  std::filesystem::create_directories(dir, ec);
  if (!ec && std::filesystem::is_directory(dir, ec)) {
    ::chmod(dir.c_str(), 0700);
  }
}

static NSData* RandomBytes(size_t count) {
  NSMutableData* data = [NSMutableData dataWithLength:count];
  if (!data ||
      SecRandomCopyBytes(kSecRandomDefault, count, data.mutableBytes) !=
          errSecSuccess) {
    return nil;
  }
  return data;
}

static void HmacSha256(const void* key, size_t key_length, const void* data,
                       size_t data_length, uint8_t out[CC_SHA256_DIGEST_LENGTH]) {
  CCHmac(kCCHmacAlgSHA256, key, key_length, data, data_length, out);
}

static void HkdfExpand32(const uint8_t prk[CC_SHA256_DIGEST_LENGTH],
                         const char* info,
                         uint8_t out[CC_SHA256_DIGEST_LENGTH]) {
  const size_t info_length = std::strlen(info);
  std::vector<uint8_t> input(info_length + 1);
  std::memcpy(input.data(), info, info_length);
  input[info_length] = 1;
  HmacSha256(prk, CC_SHA256_DIGEST_LENGTH, input.data(), input.size(), out);
}

static NSData* SponsorMachineIdentity() {
  io_service_t service = IOServiceGetMatchingService(
      kIOMainPortDefault, IOServiceMatching("IOPlatformExpertDevice"));
  if (!service) {
    return nil;
  }
  CFTypeRef value = IORegistryEntryCreateCFProperty(
      service, CFSTR("IOPlatformUUID"), kCFAllocatorDefault, 0);
  IOObjectRelease(service);
  if (!value) {
    return nil;
  }
  NSString* uuid = CFBridgingRelease(value);
  if (![uuid isKindOfClass:[NSString class]] || !uuid.length) {
    return nil;
  }
  return [uuid dataUsingEncoding:NSUTF8StringEncoding];
}

static NSData* SponsorSessionIKM() {
  NSData* uuid = SponsorMachineIdentity();
  if (!uuid.length) {
    return nil;
  }
  NSMutableData* ikm = [NSMutableData dataWithData:uuid];
  uint8_t pepper[32];
  for (size_t i = 0; i < sizeof(pepper); ++i) {
    pepper[i] = kSponsorSessionPepperA[i] ^ kSponsorSessionPepperB[i];
  }
  [ikm appendBytes:pepper length:sizeof(pepper)];
  const std::string context =
      ":" + std::to_string(getuid()) + ":" +
      (NSHomeDirectory().UTF8String ?: "") + ":com.yapps.xennative";
  [ikm appendBytes:context.data() length:context.size()];
  return ikm;
}

static void DeriveSponsorSessionKeys(NSData* salt, NSData* ikm,
                                     uint8_t enc_key[32], uint8_t mac_key[32]) {
  uint8_t prk[CC_SHA256_DIGEST_LENGTH];
  HmacSha256(salt.bytes, salt.length, ikm.bytes, ikm.length, prk);
  HkdfExpand32(prk, "XenNative sponsor session enc v1", enc_key);
  HkdfExpand32(prk, "XenNative sponsor session mac v1", mac_key);
  std::memset(prk, 0, sizeof(prk));
}

static NSData* AES256CBCEncrypt(NSData* plaintext, const uint8_t key[32],
                                const uint8_t iv[kSponsorSessionIVSize]) {
  NSMutableData* out =
      [NSMutableData dataWithLength:plaintext.length + kCCBlockSizeAES128];
  size_t moved = 0;
  CCCryptorStatus status = CCCrypt(
      kCCEncrypt, kCCAlgorithmAES, kCCOptionPKCS7Padding, key, 32, iv,
      plaintext.bytes, plaintext.length, out.mutableBytes, out.length, &moved);
  if (status != kCCSuccess) {
    return nil;
  }
  out.length = moved;
  return out;
}

static NSData* AES256CBCDecrypt(NSData* ciphertext, const uint8_t key[32],
                                const uint8_t iv[kSponsorSessionIVSize]) {
  if (ciphertext.length == 0 || ciphertext.length % kCCBlockSizeAES128 != 0) {
    return nil;
  }
  NSMutableData* out =
      [NSMutableData dataWithLength:ciphertext.length + kCCBlockSizeAES128];
  size_t moved = 0;
  CCCryptorStatus status = CCCrypt(
      kCCDecrypt, kCCAlgorithmAES, kCCOptionPKCS7Padding, key, 32, iv,
      ciphertext.bytes, ciphertext.length, out.mutableBytes, out.length,
      &moved);
  if (status != kCCSuccess) {
    return nil;
  }
  out.length = moved;
  return out;
}

static bool ConstantTimeEqual(const uint8_t* a, const uint8_t* b, size_t n) {
  uint8_t diff = 0;
  for (size_t i = 0; i < n; ++i) {
    diff |= a[i] ^ b[i];
  }
  return diff == 0;
}

static NSData* ReadFileData(const std::filesystem::path& path) {
  int fd = ::open(path.c_str(), O_RDONLY);
  if (fd < 0) {
    return nil;
  }
  struct stat info;
  if (::fstat(fd, &info) != 0 || info.st_size <= 0 ||
      info.st_size > 256 * 1024) {
    ::close(fd);
    return nil;
  }
  NSMutableData* data =
      [NSMutableData dataWithLength:static_cast<NSUInteger>(info.st_size)];
  size_t offset = 0;
  while (offset < data.length) {
    ssize_t n = ::read(fd, static_cast<uint8_t*>(data.mutableBytes) + offset,
                       data.length - offset);
    if (n <= 0) {
      if (n < 0 && errno == EINTR) {
        continue;
      }
      break;
    }
    offset += static_cast<size_t>(n);
  }
  ::close(fd);
  if (offset != data.length) {
    return nil;
  }
  return data;
}

static bool WriteFileAtomic0600(const std::filesystem::path& path,
                                NSData* data) {
  const std::filesystem::path dir = path.parent_path();
  EnsureSponsorDir(dir);
  if (!std::filesystem::is_directory(dir)) {
    return false;
  }
  const std::string pattern =
      (dir / (".xnss-" + std::to_string(getpid()) + "-XXXXXX")).string();
  std::vector<char> temp(pattern.begin(), pattern.end());
  temp.push_back('\0');
  int fd = ::mkstemp(temp.data());
  if (fd < 0) {
    return false;
  }
  bool ok = ::fchmod(fd, 0600) == 0;
  const uint8_t* bytes = static_cast<const uint8_t*>(data.bytes);
  size_t offset = 0;
  while (ok && offset < data.length) {
    ssize_t n = ::write(fd, bytes + offset, data.length - offset);
    if (n <= 0) {
      if (n < 0 && errno == EINTR) {
        continue;
      }
      ok = false;
      break;
    }
    offset += static_cast<size_t>(n);
  }
  if (ok && ::fsync(fd) != 0) {
    ok = false;
  }
  if (::close(fd) != 0) {
    ok = false;
  }
  if (ok) {
    std::error_code ec;
    std::filesystem::rename(std::filesystem::path(temp.data()), path, ec);
    ok = !ec;
  }
  if (!ok) {
    ::unlink(temp.data());
  }
  return ok;
}

static NSDictionary* ReadSponsorSession(NSString* provider) {
  NSData* file = ReadFileData(SponsorSessionPath(provider));
  if (file.length < kSponsorSessionHeaderSize + kSponsorSessionMacSize) {
    return nil;
  }
  const uint8_t* bytes = static_cast<const uint8_t*>(file.bytes);
  if (std::memcmp(bytes, "XNSS", 4) != 0) {
    return nil;
  }
  uint32_t version = 0;
  std::memcpy(&version, bytes + 4, sizeof(version));
  if (ntohl(version) != kSponsorSessionVersion) {
    return nil;
  }
  const uint8_t* salt = bytes + 8;
  const uint8_t* iv = salt + kSponsorSessionSaltSize;
  const size_t cipher_length = file.length - kSponsorSessionHeaderSize -
                               kSponsorSessionMacSize;
  if (cipher_length == 0 || cipher_length % kCCBlockSizeAES128 != 0) {
    return nil;
  }
  const uint8_t* ciphertext = bytes + kSponsorSessionHeaderSize;
  const uint8_t* file_mac = ciphertext + cipher_length;

  NSData* ikm = SponsorSessionIKM();
  if (!ikm.length) {
    return nil;
  }
  NSData* salt_data =
      [NSData dataWithBytes:salt length:kSponsorSessionSaltSize];
  uint8_t enc_key[32];
  uint8_t mac_key[32];
  DeriveSponsorSessionKeys(salt_data, ikm, enc_key, mac_key);
  uint8_t computed_mac[CC_SHA256_DIGEST_LENGTH];
  HmacSha256(mac_key, sizeof(mac_key), bytes,
             kSponsorSessionHeaderSize + cipher_length, computed_mac);
  const bool mac_ok =
      ConstantTimeEqual(computed_mac, file_mac, kSponsorSessionMacSize);
  std::memset(mac_key, 0, sizeof(mac_key));
  if (!mac_ok) {
    std::memset(enc_key, 0, sizeof(enc_key));
    return nil;
  }
  NSData* cipher_data =
      [NSData dataWithBytes:ciphertext length:cipher_length];
  NSData* plain = AES256CBCDecrypt(cipher_data, enc_key, iv);
  std::memset(enc_key, 0, sizeof(enc_key));
  if (!plain) {
    return nil;
  }
  id json = [NSJSONSerialization JSONObjectWithData:plain options:0 error:nil];
  return [json isKindOfClass:[NSDictionary class]] ? json : nil;
}

static void SaveSponsorSession(NSString* provider, NSDictionary* dictionary) {
  if (!dictionary) {
    return;
  }
  NSData* plain =
      [NSJSONSerialization dataWithJSONObject:dictionary options:0 error:nil];
  NSData* ikm = SponsorSessionIKM();
  NSData* salt = RandomBytes(kSponsorSessionSaltSize);
  NSData* iv = RandomBytes(kSponsorSessionIVSize);
  if (!plain || !ikm.length || !salt || !iv) {
    return;
  }
  uint8_t enc_key[32];
  uint8_t mac_key[32];
  DeriveSponsorSessionKeys(salt, ikm, enc_key, mac_key);
  NSData* ciphertext =
      AES256CBCEncrypt(plain, enc_key, static_cast<const uint8_t*>(iv.bytes));
  if (!ciphertext) {
    std::memset(enc_key, 0, sizeof(enc_key));
    std::memset(mac_key, 0, sizeof(mac_key));
    return;
  }
  NSMutableData* file = [NSMutableData data];
  [file appendBytes:"XNSS" length:4];
  const uint32_t version = htonl(kSponsorSessionVersion);
  [file appendBytes:&version length:sizeof(version)];
  [file appendData:salt];
  [file appendData:iv];
  [file appendData:ciphertext];
  uint8_t mac[CC_SHA256_DIGEST_LENGTH];
  HmacSha256(mac_key, sizeof(mac_key), file.bytes, file.length, mac);
  [file appendBytes:mac length:sizeof(mac)];
  std::memset(enc_key, 0, sizeof(enc_key));
  std::memset(mac_key, 0, sizeof(mac_key));
  if (!WriteFileAtomic0600(SponsorSessionPath(provider), file)) {
    XELOGW("Sponsor: could not save the {} sponsor session",
           provider.UTF8String ?: "?");
  }
}

static void DeleteSponsorSession(NSString* provider) {
  std::error_code ec;
  std::filesystem::remove(SponsorSessionPath(provider), ec);
}

// ---------------------------------------------------------------------------
// Sponsor appearance: decrypt the embedded sponsor icon and switch the app
// icon plus the Finder bundle icon. The icon is encrypted so the public repo
// carries no plaintext sponsor artwork; the key is part of the app.
// ---------------------------------------------------------------------------

static const uint8_t kSponsorKeyA[32] = {
    0xbb, 0x78, 0x8b, 0x5d, 0xb2, 0xf8, 0xb4, 0xe8,
    0x28, 0xf5, 0xbb, 0xda, 0xb9, 0x5b, 0xd9, 0x02,
    0x31, 0x7b, 0x0b, 0xc8, 0x00, 0x03, 0x62, 0x9a,
    0x26, 0xf1, 0xf2, 0x2e, 0xa8, 0x13, 0x1b, 0x8d,
};
static const uint8_t kSponsorKeyB[32] = {
    0xa9, 0xfa, 0x99, 0x00, 0xf5, 0x8b, 0x78, 0x81,
    0x33, 0xdb, 0x16, 0xfb, 0x74, 0x31, 0x92, 0xd4,
    0x28, 0xe9, 0xd9, 0x9b, 0xd5, 0xa4, 0x99, 0xf4,
    0xbb, 0xa9, 0xd6, 0x77, 0x4a, 0xa1, 0x3a, 0xe8,
};

static NSData* DecryptSponsorIconData() {
  NSURL* url = [[NSBundle mainBundle] URLForResource:@"xennative-sponsor"
                                      withExtension:@"pak"];
  if (!url) {
    return nil;
  }
  NSData* pak = [NSData dataWithContentsOfURL:url
                                      options:NSDataReadingMappedIfSafe
                                        error:nil];
  const size_t header_size = 24;
  const size_t mac_size = CC_SHA256_DIGEST_LENGTH;
  if (!pak || pak.length < header_size + kCCBlockSizeAES128 + mac_size) {
    return nil;
  }
  const uint8_t* bytes = static_cast<const uint8_t*>(pak.bytes);
  if (memcmp(bytes, "XNSP", 4) != 0 || bytes[4] != 1) {
    return nil;
  }
  const size_t cipher_length = pak.length - header_size - mac_size;
  if (cipher_length == 0 || cipher_length % kCCBlockSizeAES128 != 0) {
    return nil;
  }
  const uint8_t* iv = bytes + 8;
  const uint8_t* cipher_text = bytes + header_size;

  uint8_t master_key[32];
  for (size_t i = 0; i < 32; ++i) {
    master_key[i] = kSponsorKeyA[i] ^ kSponsorKeyB[i];
  }
  static const char kEncLabel[] = "xennative-sponsor-enc";
  static const char kMacLabel[] = "xennative-sponsor-mac";
  uint8_t enc_key[CC_SHA256_DIGEST_LENGTH];
  uint8_t mac_key[CC_SHA256_DIGEST_LENGTH];
  CCHmac(kCCHmacAlgSHA256, master_key, sizeof(master_key), kEncLabel,
         sizeof(kEncLabel) - 1, enc_key);
  CCHmac(kCCHmacAlgSHA256, master_key, sizeof(master_key), kMacLabel,
         sizeof(kMacLabel) - 1, mac_key);

  uint8_t computed_mac[CC_SHA256_DIGEST_LENGTH];
  CCHmac(kCCHmacAlgSHA256, mac_key, sizeof(mac_key), bytes,
         pak.length - mac_size, computed_mac);
  uint8_t mac_diff = 0;
  for (size_t i = 0; i < mac_size; ++i) {
    mac_diff |= computed_mac[i] ^ bytes[pak.length - mac_size + i];
  }
  if (mac_diff != 0) {
    memset(master_key, 0, sizeof(master_key));
    memset(enc_key, 0, sizeof(enc_key));
    memset(mac_key, 0, sizeof(mac_key));
    return nil;
  }

  NSMutableData* plain =
      [NSMutableData dataWithLength:cipher_length + kCCBlockSizeAES128];
  size_t plain_length = 0;
  CCCryptorStatus status = CCCrypt(
      kCCDecrypt, kCCAlgorithmAES, kCCOptionPKCS7Padding, enc_key,
      sizeof(enc_key), iv, cipher_text, cipher_length, plain.mutableBytes,
      plain.length, &plain_length);
  memset(master_key, 0, sizeof(master_key));
  memset(enc_key, 0, sizeof(enc_key));
  memset(mac_key, 0, sizeof(mac_key));
  if (status != kCCSuccess) {
    return nil;
  }
  plain.length = plain_length;
  return plain;
}

static NSImage* LoadSponsorIcon() {
  NSData* data = DecryptSponsorIconData();
  if (!data) {
    XELOGE("Sponsor: could not decrypt embedded sponsor icon");
    return nil;
  }
  NSImage* image = [[NSImage alloc] initWithData:data];
  if (!image) {
    XELOGE("Sponsor: embedded sponsor icon is not a valid image");
  }
  return image;
}

static void ApplySponsorAppearance(bool enabled) {
  if (!enabled) {
    [NSApp setApplicationIconImage:nil];
    NSBundle* bundle = [NSBundle mainBundle];
    if ([bundle.bundlePath.pathExtension isEqualToString:@"app"]) {
      [[NSWorkspace sharedWorkspace] setIcon:nil
                                      forFile:bundle.bundlePath
                                      options:0];
    }
    [NSApp.dockTile display];
    return;
  }
  NSImage* icon = LoadSponsorIcon();
  if (!icon) {
    return;
  }
  [NSApp setApplicationIconImage:icon];
  NSBundle* bundle = [NSBundle mainBundle];
  if ([bundle.bundlePath.pathExtension isEqualToString:@"app"]) {
    [[NSWorkspace sharedWorkspace] setIcon:icon
                                    forFile:bundle.bundlePath
                                    options:0];
  }
  [NSApp.dockTile display];
  XELOGI("Sponsor: applied sponsor app icon");
}

static void RefreshSponsorAppearance() {
  const bool desired = SponsorIsActiveInternal();
  if (desired == appearance_active) {
    return;
  }
  appearance_active = desired;
  ApplySponsorAppearance(desired);
}

// ---------------------------------------------------------------------------
// HTTP helpers
// ---------------------------------------------------------------------------

static NSDictionary* ParseJSONData(NSData* data) {
  if (!data.length) {
    return nil;
  }
  id parsed = [NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
  return [parsed isKindOfClass:[NSDictionary class]] ? parsed : nil;
}

static void PostForm(NSString* url_string,
                     NSDictionary<NSString*, NSString*>* fields,
                     void (^completion)(NSDictionary*, NSInteger, NSError*)) {
  NSURLComponents* components = [NSURLComponents componentsWithString:url_string];
  if (!components) {
    completion(nil, 0, nil);
    return;
  }
  NSMutableArray<NSURLQueryItem*>* items = [NSMutableArray array];
  for (NSString* key in fields) {
    [items addObject:[NSURLQueryItem queryItemWithName:key
                                                  value:fields[key]]];
  }
  components.queryItems = items;
  NSString* body = components.percentEncodedQuery ?: @"";
  // Keep the form fields out of the request URL; only the body carries them.
  components.queryItems = nil;
  NSMutableURLRequest* request =
      [NSMutableURLRequest requestWithURL:components.URL];
  request.HTTPMethod = @"POST";
  [request setValue:@"application/x-www-form-urlencoded"
      forHTTPHeaderField:@"Content-Type"];
  [request setValue:@"application/json" forHTTPHeaderField:@"Accept"];
  [request setValue:kUserAgent forHTTPHeaderField:@"User-Agent"];
  request.HTTPBody = [body dataUsingEncoding:NSUTF8StringEncoding];
  NSURLSessionDataTask* task = [[NSURLSession sharedSession]
      dataTaskWithRequest:request
        completionHandler:^(NSData* data, NSURLResponse* response,
                            NSError* error) {
          NSInteger status = [response isKindOfClass:[NSHTTPURLResponse class]]
                                 ? [(NSHTTPURLResponse*)response statusCode]
                                 : 0;
          NSDictionary* json = ParseJSONData(data);
          dispatch_async(dispatch_get_main_queue(), ^{
            completion(json, status, error);
          });
        }];
  [task resume];
}

static void RequestJSON(NSString* method, NSString* url_string,
                        NSString* bearer_token, NSDictionary* json_body,
                        void (^completion)(NSDictionary*, NSInteger,
                                           NSError*)) {
  NSURL* url = [NSURL URLWithString:url_string];
  if (!url) {
    completion(nil, 0, nil);
    return;
  }
  NSMutableURLRequest* request = [NSMutableURLRequest requestWithURL:url];
  request.HTTPMethod = method;
  [request setValue:@"application/json" forHTTPHeaderField:@"Accept"];
  [request setValue:kUserAgent forHTTPHeaderField:@"User-Agent"];
  if (bearer_token.length) {
    [request setValue:[@"Bearer " stringByAppendingString:bearer_token]
        forHTTPHeaderField:@"Authorization"];
  }
  if (json_body) {
    request.HTTPBody =
        [NSJSONSerialization dataWithJSONObject:json_body options:0 error:nil];
    [request setValue:@"application/json" forHTTPHeaderField:@"Content-Type"];
  }
  NSURLSessionDataTask* task = [[NSURLSession sharedSession]
      dataTaskWithRequest:request
        completionHandler:^(NSData* data, NSURLResponse* response,
                            NSError* error) {
          NSInteger status = [response isKindOfClass:[NSHTTPURLResponse class]]
                                 ? [(NSHTTPURLResponse*)response statusCode]
                                 : 0;
          NSDictionary* json = ParseJSONData(data);
          dispatch_async(dispatch_get_main_queue(), ^{
            completion(json, status, error);
          });
        }];
  [task resume];
}

// ---------------------------------------------------------------------------
// GitHub Sponsors: device-flow sign-in and GraphQL sponsorship check
// ---------------------------------------------------------------------------

static void ClearGitHubTokenStorage() {
  github_access_token = nil;
  github_refresh_token = nil;
  github_expires_at = 0;
  DeleteSponsorSession(kGitHubSessionProvider);
}

static void PersistGitHubSession() {
  if (!github_access_token.length && !github_refresh_token.length) {
    DeleteSponsorSession(kGitHubSessionProvider);
    return;
  }
  NSMutableDictionary* stored = [NSMutableDictionary dictionary];
  if (github_access_token.length) {
    stored[@"access_token"] = github_access_token;
  }
  if (github_refresh_token.length) {
    stored[@"refresh_token"] = github_refresh_token;
  }
  if (github_expires_at > 0) {
    stored[@"expires_at"] = @(github_expires_at);
  }
  if (!github_state.login.empty()) {
    stored[@"login"] = [NSString stringWithUTF8String:github_state.login.c_str()];
  }
  stored[@"active"] = @(github_state.active);
  SaveSponsorSession(kGitHubSessionProvider, stored);
}

static void LoadGitHubSession() {
  NSDictionary* stored =
      ReadSponsorSession(kGitHubSessionProvider);
  if (!stored) {
    return;
  }
  id access = stored[@"access_token"];
  if ([access isKindOfClass:[NSString class]] && [access length]) {
    github_access_token = access;
  }
  id refresh = stored[@"refresh_token"];
  if ([refresh isKindOfClass:[NSString class]] && [refresh length]) {
    github_refresh_token = refresh;
  }
  id expires = stored[@"expires_at"];
  if ([expires isKindOfClass:[NSNumber class]]) {
    github_expires_at = [expires doubleValue];
  }
  if (!github_access_token.length && !github_refresh_token.length) {
    return;
  }
  github_state.signed_in = true;
  id login = stored[@"login"];
  if ([login isKindOfClass:[NSString class]]) {
    github_state.login = ToStdString(login);
  }
  id active = stored[@"active"];
  if ([active isKindOfClass:[NSNumber class]]) {
    github_state.active = [active boolValue];
  }
}

static void StopGitHubPolling() {
  if (github_poll_timer) {
    [github_poll_timer invalidate];
    github_poll_timer = nil;
  }
}

static void ValidateGitHub();

static void RefreshGitHubToken(uint64_t generation,
                               void (^completion)(BOOL, BOOL)) {
  if (!github_refresh_token.length) {
    completion(NO, NO);
    return;
  }
  NSDictionary* fields = @{
    @"client_id" : kGitHubClientID,
    @"grant_type" : @"refresh_token",
    @"refresh_token" : github_refresh_token,
  };
  PostForm(@"https://github.com/login/oauth/access_token", fields,
           ^(NSDictionary* json, NSInteger status, NSError* error) {
             if (generation != github_generation) {
               return;
             }
             if (error || !json || status == 0 || status >= 500) {
               completion(NO, YES);
               return;
             }
             id token = json[@"access_token"];
             if (![token isKindOfClass:[NSString class]] || ![token length]) {
               completion(NO, NO);
               return;
             }
             github_access_token = token;
             id refresh = json[@"refresh_token"];
             if ([refresh isKindOfClass:[NSString class]] && [refresh length]) {
               github_refresh_token = refresh;
             } else {
               github_refresh_token = nil;
             }
             id expires = json[@"expires_in"];
             github_expires_at =
                 [expires isKindOfClass:[NSNumber class]]
                     ? [[NSDate date] timeIntervalSince1970] +
                           [expires doubleValue]
                     : 0;
             PersistGitHubSession();
             completion(YES, NO);
           });
}

static void WithValidGitHubToken(uint64_t generation,
                                 void (^completion)(BOOL, BOOL)) {
  if (!github_access_token.length) {
    if (github_refresh_token.length) {
      RefreshGitHubToken(generation, completion);
    } else {
      completion(NO, NO);
    }
    return;
  }
  const NSTimeInterval now = [[NSDate date] timeIntervalSince1970];
  if (github_expires_at > 0 && now >= github_expires_at - 60) {
    if (github_refresh_token.length) {
      RefreshGitHubToken(generation, completion);
    } else {
      completion(NO, NO);
    }
    return;
  }
  completion(YES, NO);
}

static void CheckGitHubSponsorship(
    uint64_t generation, bool retried,
    void (^completion)(SponsorFetchStatus, NSString*, BOOL)) {
  static NSString* const kQuery =
      @"query { viewer { login sponsorshipsAsSponsor(first: 100, "
      @"activeOnly: true) { nodes { isActive sponsorable { __typename "
      @"... on User { login } ... on Organization { login } } } } } }";
  RequestJSON(@"POST", @"https://api.github.com/graphql", github_access_token,
              @{@"query" : kQuery},
              ^(NSDictionary* json, NSInteger status, NSError* error) {
                if (generation != github_generation) {
                  return;
                }
                if (status == 401 && !retried && github_refresh_token.length) {
                  RefreshGitHubToken(
                      generation, ^(BOOL refreshed, BOOL transient) {
                        if (generation != github_generation) {
                          return;
                        }
                        if (refreshed) {
                          CheckGitHubSponsorship(generation, true, completion);
                        } else {
                          completion(transient ? SponsorFetchTransient
                                               : SponsorFetchAuthError,
                                     nil, NO);
                        }
                      });
                  return;
                }
                if (status == 401) {
                  completion(SponsorFetchAuthError, nil, NO);
                  return;
                }
                if (error || status == 0 || status >= 500 || !json) {
                  completion(SponsorFetchTransient, nil, NO);
                  return;
                }
                if (status != 200) {
                  completion(SponsorFetchError, nil, NO);
                  return;
                }
                NSDictionary* data = json[@"data"];
                NSDictionary* viewer = [data isKindOfClass:[NSDictionary class]]
                                           ? data[@"viewer"]
                                           : nil;
                if (![viewer isKindOfClass:[NSDictionary class]]) {
                  completion(SponsorFetchError, nil, NO);
                  return;
                }
                NSString* login =
                    [viewer[@"login"] isKindOfClass:[NSString class]]
                        ? viewer[@"login"]
                        : @"";
                // The maintainer's own account unlocks the sponsor appearance
                // without sponsoring itself.
                BOOL active =
                    [login caseInsensitiveCompare:kGitHubSponsorLogin] ==
                    NSOrderedSame;
                NSDictionary* connection = viewer[@"sponsorshipsAsSponsor"];
                NSArray* nodes =
                    [connection isKindOfClass:[NSDictionary class]] &&
                            [connection[@"nodes"] isKindOfClass:[NSArray class]]
                        ? connection[@"nodes"]
                        : @[];
                for (id candidate in nodes) {
                  if (![candidate isKindOfClass:[NSDictionary class]]) {
                    continue;
                  }
                  NSDictionary* node = candidate;
                  id is_active = node[@"isActive"];
                  if ([is_active isKindOfClass:[NSNumber class]] &&
                      ![is_active boolValue]) {
                    continue;
                  }
                  NSDictionary* sponsorable = node[@"sponsorable"];
                  if (![sponsorable isKindOfClass:[NSDictionary class]]) {
                    continue;
                  }
                  id sponsorable_login = sponsorable[@"login"];
                  if ([sponsorable_login isKindOfClass:[NSString class]] &&
                      [sponsorable_login
                          caseInsensitiveCompare:kGitHubSponsorLogin] ==
                          NSOrderedSame) {
                    active = YES;
                    break;
                  }
                }
                completion(SponsorFetchOk, login, active);
              });
}

static void ValidateGitHub() {
  if (github_state.validating) {
    return;
  }
  const uint64_t generation = github_generation;
  github_state.validating = true;
  NotifySponsorStateChanged();
  WithValidGitHubToken(generation, ^(BOOL has_token, BOOL transient) {
    if (generation != github_generation) {
      return;
    }
    if (!has_token) {
      github_state.validating = false;
      if (transient) {
        github_state.error = "could not reach GitHub";
        NotifySponsorStateChanged();
      } else {
        ClearGitHubTokenStorage();
        github_state.signed_in = false;
        github_state.active = false;
        github_state.login.clear();
        github_state.error = "no GitHub session";
        NotifySponsorStateChanged();
        RefreshSponsorAppearance();
      }
      return;
    }
    CheckGitHubSponsorship(
        generation, false,
        ^(SponsorFetchStatus fetch_status, NSString* login, BOOL active) {
          if (generation != github_generation) {
            return;
          }
          github_state.validating = false;
          if (fetch_status == SponsorFetchOk) {
            github_state.signed_in = true;
            github_state.active = active;
            github_state.login = ToStdString(login);
            github_state.error.clear();
            github_state.pending = false;
            PersistGitHubSession();
            NotifySponsorStateChanged();
            RefreshSponsorAppearance();
          } else if (fetch_status == SponsorFetchAuthError) {
            ClearGitHubTokenStorage();
            github_state.signed_in = false;
            github_state.active = false;
            github_state.login.clear();
            github_state.error = "session expired";
            NotifySponsorStateChanged();
            RefreshSponsorAppearance();
          } else {
            github_state.error =
                fetch_status == SponsorFetchTransient ? "could not reach GitHub"
                                                      : "GitHub sign-in failed";
            NotifySponsorStateChanged();
          }
        });
  });
}

static void ScheduleGitHubPoll(uint64_t generation);

static void PollGitHubDeviceCode(uint64_t generation) {
  if (!github_state.pending || !github_device_code.length ||
      generation != github_generation) {
    return;
  }
  NSDictionary* fields = @{
    @"client_id" : kGitHubClientID,
    @"device_code" : github_device_code,
    @"grant_type" : @"urn:ietf:params:oauth:grant-type:device_code",
  };
  PostForm(@"https://github.com/login/oauth/access_token", fields,
           ^(NSDictionary* json, NSInteger status, NSError* error) {
             if (!github_state.pending ||
                 generation != github_generation) {
               return;
             }
             NSString* error_code =
                 [json[@"error"] isKindOfClass:[NSString class]]
                     ? json[@"error"]
                     : nil;
             if ([error_code isEqualToString:@"authorization_pending"]) {
               ScheduleGitHubPoll(generation);
               return;
             }
             if ([error_code isEqualToString:@"slow_down"]) {
               github_poll_interval += 5.0;
               ScheduleGitHubPoll(generation);
               return;
             }
             if (error_code.length) {
               StopGitHubPolling();
               github_state.pending = false;
               github_state.user_code.clear();
               github_device_code = nil;
               github_state.error = ToStdString(error_code);
               NotifySponsorStateChanged();
               ShowSponsorAlert(@"GitHub sign-in",
                                @"GitHub sign-in was cancelled or expired.");
               return;
             }
             if (error || status == 0 || status >= 500) {
               ScheduleGitHubPoll(generation);
               return;
             }
             NSString* token =
                 [json[@"access_token"] isKindOfClass:[NSString class]]
                     ? json[@"access_token"]
                     : nil;
             if (!token.length) {
               ScheduleGitHubPoll(generation);
               return;
             }
             StopGitHubPolling();
             github_device_code = nil;
             github_state.pending = false;
             github_state.user_code.clear();
             github_state.error.clear();
             github_access_token = token;
             id refresh = json[@"refresh_token"];
             if ([refresh isKindOfClass:[NSString class]] && [refresh length]) {
               github_refresh_token = refresh;
             } else {
               github_refresh_token = nil;
             }
             id expires = json[@"expires_in"];
             github_expires_at =
                 [expires isKindOfClass:[NSNumber class]]
                     ? [[NSDate date] timeIntervalSince1970] +
                           [expires doubleValue]
                     : 0;
             github_state.signed_in = true;
             github_state.active = false;
             github_state.login.clear();
             PersistGitHubSession();
             NotifySponsorStateChanged();
             ValidateGitHub();
           });
}

static void ScheduleGitHubPoll(uint64_t generation) {
  StopGitHubPolling();
  NSTimer* timer = [NSTimer
      timerWithTimeInterval:github_poll_interval
                    repeats:NO
                      block:^(NSTimer* t) {
                        if (!github_state.pending ||
                            generation != github_generation) {
                          return;
                        }
                        PollGitHubDeviceCode(generation);
                      }];
  github_poll_timer = timer;
  [[NSRunLoop mainRunLoop] addTimer:timer forMode:NSRunLoopCommonModes];
}

static void StartGitHubSignIn() {
  if (github_state.pending) {
    return;
  }
  const uint64_t generation = ++github_generation;
  StopGitHubPolling();
  github_device_code = nil;
  ClearGitHubTokenStorage();
  github_state = ProviderState();
  github_state.pending = true;
  NotifySponsorStateChanged();
  RefreshSponsorAppearance();

  NSDictionary* fields = @{
    @"client_id" : kGitHubClientID,
    @"scope" : @"read:user",
  };
  PostForm(@"https://github.com/login/device/code", fields,
           ^(NSDictionary* json, NSInteger status, NSError* error) {
             if (!github_state.pending ||
                 generation != github_generation) {
               return;
             }
             id device = json[@"device_code"];
             id code = json[@"user_code"];
             if (![device isKindOfClass:[NSString class]] ||
                 ![code isKindOfClass:[NSString class]]) {
               github_state.pending = false;
               github_state.error = "device code request failed";
               NotifySponsorStateChanged();
               ShowSponsorAlert(@"GitHub sign-in",
                                @"Could not start GitHub sign-in. Please try "
                                @"again.");
               return;
             }
             github_device_code = device;
             github_state.user_code = ToStdString(code);
             id uri = json[@"verification_uri"];
             NSString* verification_uri =
                 [uri isKindOfClass:[NSString class]]
                     ? uri
                     : @"https://github.com/login/device";
             id interval = json[@"interval"];
             github_poll_interval =
                 [interval isKindOfClass:[NSNumber class]]
                     ? MAX(1.0, [interval doubleValue])
                     : 5.0;
             NotifySponsorStateChanged();

             NSPasteboard* pasteboard = [NSPasteboard generalPasteboard];
             [pasteboard clearContents];
             [pasteboard setString:code forType:NSPasteboardTypeString];
             NSURL* url = [NSURL URLWithString:verification_uri];
             if (url) {
               [[NSWorkspace sharedWorkspace] openURL:url];
             }
             ScheduleGitHubPoll(generation);
             NSString* message =
                 [NSString stringWithFormat:
                               @"Open GitHub in your browser and enter this "
                               @"code to sign in:\n\n%@\n\nThe code has also "
                               @"been copied to your clipboard.",
                               code];
             ShowSponsorAlert(@"Sign in with GitHub", message);
           });
}

// ---------------------------------------------------------------------------
// Patreon: authorization code + PKCE through the system browser and a
// loopback callback, then membership verification with the v2 identity API.
// ---------------------------------------------------------------------------

static NSString* RandomURLSafeString(size_t byte_count) {
  NSMutableData* bytes = [NSMutableData dataWithLength:byte_count];
  if (SecRandomCopyBytes(kSecRandomDefault, byte_count, bytes.mutableBytes) !=
      errSecSuccess) {
    arc4random_buf(bytes.mutableBytes, byte_count);
  }
  NSString* base64 = [bytes base64EncodedStringWithOptions:0];
  base64 = [base64 stringByReplacingOccurrencesOfString:@"+" withString:@"-"];
  base64 = [base64 stringByReplacingOccurrencesOfString:@"/" withString:@"_"];
  base64 =
      [base64 stringByReplacingOccurrencesOfString:@"=" withString:@""];
  return base64;
}

static NSString* Base64URLFromData(NSData* data) {
  NSString* base64 = [data base64EncodedStringWithOptions:0];
  base64 = [base64 stringByReplacingOccurrencesOfString:@"+" withString:@"-"];
  base64 = [base64 stringByReplacingOccurrencesOfString:@"/" withString:@"_"];
  base64 =
      [base64 stringByReplacingOccurrencesOfString:@"=" withString:@""];
  return base64;
}

static NSSet<NSString*>* PatreonPaidTierIDs() {
  static NSSet<NSString*>* tiers = [NSSet
      setWithObjects:@"30330089", @"30330091", @"30330094", nil];
  return tiers;
}

static void ClearPatreonTokenStorage() {
  patreon_access_token = nil;
  patreon_refresh_token = nil;
  patreon_expires_at = 0;
  DeleteSponsorSession(kPatreonSessionProvider);
}

static void PersistPatreonSession() {
  if (!patreon_access_token.length && !patreon_refresh_token.length) {
    DeleteSponsorSession(kPatreonSessionProvider);
    return;
  }
  NSMutableDictionary* stored = [NSMutableDictionary dictionary];
  if (patreon_access_token.length) {
    stored[@"access_token"] = patreon_access_token;
  }
  if (patreon_refresh_token.length) {
    stored[@"refresh_token"] = patreon_refresh_token;
  }
  if (patreon_expires_at > 0) {
    stored[@"expires_at"] = @(patreon_expires_at);
  }
  if (!patreon_state.login.empty()) {
    stored[@"login"] =
        [NSString stringWithUTF8String:patreon_state.login.c_str()];
  }
  stored[@"active"] = @(patreon_state.active);
  SaveSponsorSession(kPatreonSessionProvider, stored);
}

static void LoadPatreonSession() {
  NSDictionary* stored =
      ReadSponsorSession(kPatreonSessionProvider);
  if (!stored) {
    return;
  }
  id access = stored[@"access_token"];
  if ([access isKindOfClass:[NSString class]] && [access length]) {
    patreon_access_token = access;
  }
  id refresh = stored[@"refresh_token"];
  if ([refresh isKindOfClass:[NSString class]] && [refresh length]) {
    patreon_refresh_token = refresh;
  }
  id expires = stored[@"expires_at"];
  if ([expires isKindOfClass:[NSNumber class]]) {
    patreon_expires_at = [expires doubleValue];
  }
  if (!patreon_access_token.length && !patreon_refresh_token.length) {
    return;
  }
  patreon_state.signed_in = true;
  id login = stored[@"login"];
  if ([login isKindOfClass:[NSString class]]) {
    patreon_state.login = ToStdString(login);
  }
  id active = stored[@"active"];
  if ([active isKindOfClass:[NSNumber class]]) {
    patreon_state.active = [active boolValue];
  }
}

static void ClosePatreonClient() {
  if (patreon_client_fd >= 0) {
    close(patreon_client_fd);
    patreon_client_fd = -1;
  }
  patreon_request_data = nil;
}

static void StopPatreonCallbackServer() {
  if (patreon_poll_timer) {
    [patreon_poll_timer invalidate];
    patreon_poll_timer = nil;
  }
  if (patreon_timeout_timer) {
    [patreon_timeout_timer invalidate];
    patreon_timeout_timer = nil;
  }
  ClosePatreonClient();
  if (patreon_listen_fd >= 0) {
    close(patreon_listen_fd);
    patreon_listen_fd = -1;
  }
}

static NSString* const kPatreonCallbackCheckIcon =
    @"<svg viewBox=\"0 0 16 16\" fill=\"none\" aria-hidden=\"true\">"
    @"<path d=\"M3.2 8.4l3 3.1 6.6-7\" stroke=\"currentColor\" "
    @"stroke-width=\"2.1\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>"
    @"</svg>";
static NSString* const kPatreonCallbackAlertIcon =
    @"<svg viewBox=\"0 0 16 16\" fill=\"none\" aria-hidden=\"true\">"
    @"<path d=\"M8 4.1v4.6\" stroke=\"currentColor\" stroke-width=\"2.1\" "
    @"stroke-linecap=\"round\"/>"
    @"<circle cx=\"8\" cy=\"11.7\" r=\"1.15\" fill=\"currentColor\"/></svg>";
static NSString* const kPatreonCallbackLockIcon =
    @"<svg viewBox=\"0 0 18 18\" fill=\"none\" aria-hidden=\"true\">"
    @"<rect x=\"4\" y=\"8\" width=\"10\" height=\"7\" rx=\"2\" "
    @"stroke=\"currentColor\" stroke-width=\"1.6\"/>"
    @"<path d=\"M6.2 8V6.2a2.8 2.8 0 015.6 0V8\" stroke=\"currentColor\" "
    @"stroke-width=\"1.6\" stroke-linecap=\"round\"/>"
    @"<circle cx=\"9\" cy=\"11.4\" r=\"1\" fill=\"currentColor\"/></svg>";

static void ReplacePatreonCallbackToken(NSMutableString* page,
                                        NSString* token, NSString* value) {
  [page replaceOccurrencesOfString:token
                        withString:value
                           options:0
                             range:NSMakeRange(0, page.length)];
}

static NSString* BuildPatreonCallbackPage(bool success, bool not_found) {
  NSString* page = [NSString
      stringWithUTF8String:xe::ui::patreon_callback_html::kTemplate];
  if (!page) {
    return @"<!doctype html><meta charset=\"utf-8\"><title>XenNative</title>";
  }
  const bool ok = success && !not_found;
  NSString* title = not_found ? @"Page not found &middot; XenNative"
                              : @"Patreon sign-in &middot; XenNative";
  NSString* eyebrow = ok
                          ? @"Patreon authorization received"
                          : not_found ? @"Local callback"
                                      : @"Patreon authorization";
  NSString* heading =
      ok ? @"You&rsquo;re all set<span class=\"accent\">.</span>"
         : not_found
             ? @"Page not found<span class=\"accent\">.</span>"
             : @"Sign-in wasn&rsquo;t completed<span class=\"accent\">.</span>";
  NSString* lead =
      ok ? @"Patreon sent you back to XenNative. You can close this tab and "
           @"return to the app to finish checking your membership."
         : not_found
             ? @"This local address only handles Patreon sign-in callbacks. "
               @"You can close this tab."
             : @"Return to XenNative and try signing in with Patreon again. "
               @"You can close this tab.";
  NSString* meta_title = ok ? @"Local sign-in completed"
                            : not_found ? @"Nothing to see here"
                                        : @"No changes were made";
  NSString* meta_detail =
      ok ? @"Handled locally on this Mac through 127.0.0.1."
         : not_found
             ? @"Return to XenNative and start Patreon sign-in from Settings "
               @"→ Sponsors."
             : @"Your sponsor status stays as it was in XenNative.";

  NSMutableString* rendered = [NSMutableString stringWithString:page];
  ReplacePatreonCallbackToken(rendered, @"%%TITLE%%", title);
  ReplacePatreonCallbackToken(rendered, @"%%BODY_CLASS%%",
                              ok ? @"" : @"state-error");
  ReplacePatreonCallbackToken(
      rendered, @"%%BADGE_TEXT%%",
      not_found ? @"Local callback" : @"Sponsor verification");
  ReplacePatreonCallbackToken(
      rendered, @"%%ICON%%",
      [NSString stringWithUTF8String:
                    xe::ui::patreon_callback_html::kAppIconDataUri]);
  ReplacePatreonCallbackToken(
      rendered, @"%%BADGE_ICON%%",
      ok ? kPatreonCallbackCheckIcon : kPatreonCallbackAlertIcon);
  ReplacePatreonCallbackToken(rendered, @"%%LOCK_ICON%%",
                              kPatreonCallbackLockIcon);
  ReplacePatreonCallbackToken(rendered, @"%%EYEBROW%%", eyebrow);
  ReplacePatreonCallbackToken(rendered, @"%%HEADING%%", heading);
  ReplacePatreonCallbackToken(rendered, @"%%LEAD%%", lead);
  ReplacePatreonCallbackToken(rendered, @"%%META_TITLE%%", meta_title);
  ReplacePatreonCallbackToken(rendered, @"%%META_DETAIL%%", meta_detail);
  return rendered;
}

static void SendPatreonCallbackResponse(int fd, int status_code,
                                        NSString* body) {
  NSData* body_data = [body dataUsingEncoding:NSUTF8StringEncoding];
  NSString* reason = status_code == 200 ? @"OK" : @"Not Found";
  NSString* header = [NSString
      stringWithFormat:
          @"HTTP/1.1 %d %@\r\nContent-Type: text/html; charset=utf-8\r\n"
          @"Content-Length: %lu\r\nConnection: close\r\nCache-Control: "
          @"no-store\r\n\r\n",
          status_code, reason, (unsigned long)body_data.length];
  NSMutableData* response = [NSMutableData data];
  [response appendData:[header dataUsingEncoding:NSUTF8StringEncoding]];
  [response appendData:body_data];
  const uint8_t* bytes = static_cast<const uint8_t*>(response.bytes);
  size_t remaining = response.length;
  while (remaining > 0) {
    ssize_t sent = send(fd, bytes, remaining, 0);
    if (sent < 0 && (errno == EAGAIN || errno == EWOULDBLOCK)) {
      struct pollfd poll_fd;
      poll_fd.fd = fd;
      poll_fd.events = POLLOUT;
      poll_fd.revents = 0;
      if (poll(&poll_fd, 1, 5000) <= 0) {
        break;
      }
      continue;
    }
    if (sent <= 0) {
      break;
    }
    bytes += sent;
    remaining -= static_cast<size_t>(sent);
  }
}

static void FetchPatreonIdentity(
    uint64_t generation, bool retried,
    void (^completion)(SponsorFetchStatus, BOOL, NSString*));

static void RefreshPatreonToken(uint64_t generation,
                                void (^completion)(BOOL, BOOL)) {
  if (!patreon_refresh_token.length) {
    completion(NO, NO);
    return;
  }
  NSDictionary* fields = @{
    @"grant_type" : @"refresh_token",
    @"refresh_token" : patreon_refresh_token,
    @"client_id" : kPatreonClientID,
  };
  PostForm(kPatreonTokenURL, fields,
           ^(NSDictionary* json, NSInteger status, NSError* error) {
             if (generation != patreon_generation) {
               return;
             }
             if (error || status == 0 || status >= 500 || !json) {
               completion(NO, YES);
               return;
             }
             id token = json[@"access_token"];
             if (![token isKindOfClass:[NSString class]] || ![token length]) {
               completion(NO, NO);
               return;
             }
             patreon_access_token = token;
             id refresh = json[@"refresh_token"];
             if ([refresh isKindOfClass:[NSString class]] && [refresh length]) {
               patreon_refresh_token = refresh;
             } else {
               patreon_refresh_token = nil;
             }
             id expires = json[@"expires_in"];
             patreon_expires_at =
                 [expires isKindOfClass:[NSNumber class]]
                     ? [[NSDate date] timeIntervalSince1970] +
                           [expires doubleValue]
                     : 0;
             PersistPatreonSession();
             completion(YES, NO);
           });
}

static void WithValidPatreonToken(uint64_t generation,
                                  void (^completion)(BOOL, BOOL)) {
  if (!patreon_access_token.length) {
    if (patreon_refresh_token.length) {
      RefreshPatreonToken(generation, completion);
    } else {
      completion(NO, NO);
    }
    return;
  }
  const NSTimeInterval now = [[NSDate date] timeIntervalSince1970];
  if (patreon_expires_at > 0 && now >= patreon_expires_at - 60) {
    if (patreon_refresh_token.length) {
      RefreshPatreonToken(generation, completion);
    } else {
      completion(NO, NO);
    }
    return;
  }
  completion(YES, NO);
}

static bool PatreonIdentityIsActive(NSDictionary* json, NSString** out_name) {
  id data_obj = json[@"data"];
  if (![data_obj isKindOfClass:[NSDictionary class]]) {
    if (out_name) {
      *out_name = @"Patreon";
    }
    return false;
  }
  NSDictionary* data = data_obj;
  NSDictionary* attrs = [data[@"attributes"] isKindOfClass:[NSDictionary class]]
                            ? data[@"attributes"]
                            : nil;
  NSString* name = nil;
  NSString* vanity = nil;
  if (attrs) {
    id full_name = attrs[@"full_name"];
    if ([full_name isKindOfClass:[NSString class]] && [full_name length]) {
      name = full_name;
    }
    id vanity_value = attrs[@"vanity"];
    if ([vanity_value isKindOfClass:[NSString class]] &&
        [vanity_value length]) {
      vanity = vanity_value;
      if (!name.length) {
        name = vanity;
      }
    }
  }
  if (!name.length) {
    name = @"Patreon";
  }
  if (out_name) {
    *out_name = name;
  }
  // The campaign creator is always treated as a sponsor, so the maintainer's
  // own Patreon account works without a membership to itself.
  id user_id = data[@"id"];
  const bool owner =
      ([user_id isKindOfClass:[NSString class]] &&
       [user_id isEqualToString:kPatreonCreatorUserID]) ||
      (vanity.length &&
       [vanity caseInsensitiveCompare:kPatreonCreatorVanity] == NSOrderedSame);
  if (owner) {
    return true;
  }

  NSArray* included = json[@"included"];
  if (![included isKindOfClass:[NSArray class]]) {
    return false;
  }
  // Match the creator campaign by id, or by the vanity returned alongside the
  // memberships if Patreon includes the campaign resource under another id.
  NSMutableSet<NSString*>* sponsor_campaign_ids =
      [NSMutableSet setWithObject:kPatreonCampaignID];
  for (id candidate in included) {
    if (![candidate isKindOfClass:[NSDictionary class]]) {
      continue;
    }
    NSDictionary* item = candidate;
    if (![item[@"type"] isEqualToString:@"campaign"]) {
      continue;
    }
    NSDictionary* attrs = [item[@"attributes"] isKindOfClass:[NSDictionary class]]
                              ? item[@"attributes"]
                              : nil;
    id vanity = attrs[@"vanity"];
    id campaign_id = item[@"id"];
    if ([campaign_id isKindOfClass:[NSString class]] &&
        [vanity isKindOfClass:[NSString class]] &&
        [vanity caseInsensitiveCompare:@"YanxReal"] == NSOrderedSame) {
      [sponsor_campaign_ids addObject:campaign_id];
    }
  }
  for (id candidate in included) {
    if (![candidate isKindOfClass:[NSDictionary class]]) {
      continue;
    }
    NSDictionary* item = candidate;
    if (![item[@"type"] isEqualToString:@"member"]) {
      continue;
    }

    NSDictionary* relationships =
        [item[@"relationships"] isKindOfClass:[NSDictionary class]]
            ? item[@"relationships"]
            : nil;
    if (!relationships) {
      continue;
    }
    NSDictionary* campaign_relationship = relationships[@"campaign"];
    NSDictionary* campaign_data =
        [campaign_relationship isKindOfClass:[NSDictionary class]]
            ? campaign_relationship[@"data"]
            : nil;
    if (![campaign_data isKindOfClass:[NSDictionary class]] ||
        ![sponsor_campaign_ids containsObject:campaign_data[@"id"]]) {
      continue;
    }
    NSDictionary* member_attrs =
        [item[@"attributes"] isKindOfClass:[NSDictionary class]]
            ? item[@"attributes"]
            : nil;
    if (!member_attrs ||
        ![member_attrs[@"patron_status"] isEqualToString:@"active_patron"]) {
      continue;
    }
    BOOL paid = NO;
    id amount = member_attrs[@"currently_entitled_amount_cents"];
    if ([amount isKindOfClass:[NSNumber class]] && [amount doubleValue] > 0) {
      paid = YES;
    }
    if (!paid) {
      NSDictionary* tiers_relationship =
          relationships[@"currently_entitled_tiers"];
      NSArray* tiers_data =
          [tiers_relationship isKindOfClass:[NSDictionary class]]
              ? tiers_relationship[@"data"]
              : nil;
      if ([tiers_data isKindOfClass:[NSArray class]]) {
        for (id tier in tiers_data) {
          if ([tier isKindOfClass:[NSDictionary class]]) {
            id tier_id = ((NSDictionary*)tier)[@"id"];
            if ([tier_id isKindOfClass:[NSString class]] &&
                [PatreonPaidTierIDs() containsObject:tier_id]) {
              paid = YES;
              break;
            }
          }
        }
      }
    }
    if (paid) {
      return true;
    }
  }
  return false;
}

static void FetchPatreonIdentity(
    uint64_t generation, bool retried,
    void (^completion)(SponsorFetchStatus, BOOL, NSString*)) {
  if (!patreon_access_token.length) {
    completion(SponsorFetchAuthError, NO, nil);
    return;
  }
  RequestJSON(@"GET", kPatreonIdentityURL, patreon_access_token, nil,
              ^(NSDictionary* json, NSInteger status, NSError* error) {
                if (generation != patreon_generation) {
                  return;
                }
                if (status == 401 && !retried && patreon_refresh_token.length) {
                  RefreshPatreonToken(
                      generation, ^(BOOL refreshed, BOOL transient) {
                        if (generation != patreon_generation) {
                          return;
                        }
                        if (refreshed) {
                          FetchPatreonIdentity(generation, true, completion);
                        } else {
                          completion(transient ? SponsorFetchTransient
                                               : SponsorFetchAuthError,
                                     NO, nil);
                        }
                      });
                  return;
                }
                if (status == 401) {
                  completion(SponsorFetchAuthError, NO, nil);
                  return;
                }
                if (error || status == 0 || status >= 500 || !json) {
                  completion(SponsorFetchTransient, NO, nil);
                  return;
                }
                if (status != 200) {
                  completion(SponsorFetchError, NO, nil);
                  return;
                }
                NSString* name = nil;
                const bool active = PatreonIdentityIsActive(json, &name);
                completion(SponsorFetchOk, active, name);
              });
}

static void ValidatePatreon() {
  if (patreon_state.validating) {
    return;
  }
  const uint64_t generation = patreon_generation;
  patreon_state.validating = true;
  NotifySponsorStateChanged();
  WithValidPatreonToken(generation, ^(BOOL has_token, BOOL transient) {
    if (generation != patreon_generation) {
      return;
    }
    if (!has_token) {
      patreon_state.validating = false;
      if (transient) {
        patreon_state.error = "could not reach Patreon";
        NotifySponsorStateChanged();
      } else {
        ClearPatreonTokenStorage();
        patreon_state.signed_in = false;
        patreon_state.active = false;
        patreon_state.login.clear();
        patreon_state.error = "no Patreon session";
        NotifySponsorStateChanged();
        RefreshSponsorAppearance();
      }
      return;
    }
    FetchPatreonIdentity(
        generation, false,
        ^(SponsorFetchStatus fetch_status, BOOL active, NSString* name) {
          if (generation != patreon_generation) {
            return;
          }
          patreon_state.validating = false;
          if (fetch_status == SponsorFetchOk) {
            patreon_state.signed_in = true;
            patreon_state.active = active;
            patreon_state.login = ToStdString(name);
            patreon_state.error.clear();
            patreon_state.pending = false;
            PersistPatreonSession();
            NotifySponsorStateChanged();
            RefreshSponsorAppearance();
          } else if (fetch_status == SponsorFetchAuthError) {
            ClearPatreonTokenStorage();
            patreon_state.signed_in = false;
            patreon_state.active = false;
            patreon_state.login.clear();
            patreon_state.error = "session expired";
            NotifySponsorStateChanged();
            RefreshSponsorAppearance();
          } else {
            patreon_state.error =
                fetch_status == SponsorFetchTransient
                    ? "could not reach Patreon"
                    : "Patreon sign-in failed";
            NotifySponsorStateChanged();
          }
        });
  });
}

static void ExchangePatreonCode(uint64_t generation, NSString* code,
                                NSString* verifier) {
  NSDictionary* fields = @{
    @"code" : code,
    @"grant_type" : @"authorization_code",
    @"client_id" : kPatreonClientID,
    @"redirect_uri" : kPatreonRedirectURI,
    @"code_verifier" : verifier,
  };
  PostForm(kPatreonTokenURL, fields,
           ^(NSDictionary* json, NSInteger status, NSError* error) {
             if (generation != patreon_generation) {
               return;
             }
             NSString* token =
                 [json[@"access_token"] isKindOfClass:[NSString class]]
                     ? json[@"access_token"]
                     : nil;
             if (error || status != 200 || !json || !token.length) {
               patreon_state.pending = false;
               patreon_state.validating = false;
               patreon_state.signed_in = false;
               patreon_state.active = false;
               patreon_state.login.clear();
               patreon_state.error = "Patreon sign-in failed";
               NotifySponsorStateChanged();
               RefreshSponsorAppearance();
               return;
             }
             patreon_access_token = token;
             id refresh = json[@"refresh_token"];
             if ([refresh isKindOfClass:[NSString class]] && [refresh length]) {
               patreon_refresh_token = refresh;
             } else {
               patreon_refresh_token = nil;
             }
             id expires = json[@"expires_in"];
             patreon_expires_at =
                 [expires isKindOfClass:[NSNumber class]]
                     ? [[NSDate date] timeIntervalSince1970] +
                           [expires doubleValue]
                     : 0;
             patreon_state.pending = false;
             patreon_state.validating = true;
             patreon_state.signed_in = true;
             patreon_state.active = false;
             patreon_state.login.clear();
             patreon_state.error.clear();
             PersistPatreonSession();
             NotifySponsorStateChanged();
             FetchPatreonIdentity(
                 generation, false,
                 ^(SponsorFetchStatus fetch_status, BOOL active,
                    NSString* name) {
                   if (generation != patreon_generation) {
                     return;
                   }
                   patreon_state.validating = false;
                   if (fetch_status == SponsorFetchOk) {
                     patreon_state.active = active;
                     patreon_state.login = ToStdString(name);
                     patreon_state.error.clear();
                     PersistPatreonSession();
                     NotifySponsorStateChanged();
                     RefreshSponsorAppearance();
                   } else if (fetch_status == SponsorFetchAuthError) {
                     ClearPatreonTokenStorage();
                     patreon_state.signed_in = false;
                     patreon_state.active = false;
                     patreon_state.login.clear();
                     patreon_state.error = "session expired";
                     NotifySponsorStateChanged();
                     RefreshSponsorAppearance();
                   } else {
                     patreon_state.error =
                         fetch_status == SponsorFetchTransient
                             ? "could not reach Patreon"
                             : "Patreon sign-in failed";
                     NotifySponsorStateChanged();
                   }
                 });
           });
}

static void PollPatreonCallback(uint64_t generation) {
  if (!patreon_state.pending || generation != patreon_generation ||
      patreon_listen_fd < 0) {
    return;
  }
  if (patreon_client_fd < 0) {
    for (;;) {
      int client = accept(patreon_listen_fd, NULL, NULL);
      if (client < 0) {
        break;
      }
      int one = 1;
      setsockopt(client, SOL_SOCKET, SO_NOSIGPIPE, &one, sizeof(one));
      if (patreon_client_fd < 0) {
        int flags = fcntl(client, F_GETFL, 0);
        fcntl(client, F_SETFL, flags | O_NONBLOCK);
        patreon_client_fd = client;
        patreon_request_data = [NSMutableData data];
      } else {
        close(client);
      }
    }
  }
  if (patreon_client_fd < 0) {
    return;
  }

  uint8_t buffer[4096];
  bool peer_closed = false;
  for (;;) {
    ssize_t received =
        recv(patreon_client_fd, buffer, sizeof(buffer), 0);
    if (received > 0) {
      [patreon_request_data appendBytes:buffer length:received];
      if (patreon_request_data.length > 16384) {
        ClosePatreonClient();
        return;
      }
    } else if (received == 0) {
      peer_closed = true;
      break;
    } else if (errno == EAGAIN || errno == EWOULDBLOCK) {
      break;
    } else {
      ClosePatreonClient();
      return;
    }
  }
  if (patreon_request_data.length == 0) {
    if (peer_closed) {
      ClosePatreonClient();
    }
    return;
  }
  NSRange header_end =
      [patreon_request_data rangeOfData:
                                 [@"\r\n\r\n"
                                     dataUsingEncoding:NSASCIIStringEncoding]
                               options:0
                                 range:NSMakeRange(0,
                                                   patreon_request_data.length)];
  if (header_end.location == NSNotFound) {
    if (peer_closed) {
      ClosePatreonClient();
    }
    return;
  }

  NSString* request_string =
      [[NSString alloc] initWithData:patreon_request_data
                            encoding:NSUTF8StringEncoding];
  NSString* first_line =
      request_string.length
          ? [[request_string componentsSeparatedByString:@"\r\n"] firstObject]
          : @"";
  NSArray<NSString*>* parts =
      [first_line componentsSeparatedByString:@" "];
  NSString* target = parts.count >= 2 ? parts[1] : @"";
  NSString* callback_origin =
      [NSString stringWithFormat:@"http://127.0.0.1:%d",
                                 static_cast<int>(kPatreonCallbackPort)];
  NSURLComponents* callback_components =
      [NSURLComponents
          componentsWithString:[callback_origin
                               stringByAppendingString:target]];
  if (!callback_components ||
      ![callback_components.path isEqualToString:@"/patreon/callback"]) {
    SendPatreonCallbackResponse(patreon_client_fd, 404,
                                BuildPatreonCallbackPage(false, true));
    ClosePatreonClient();
    return;
  }

  NSMutableDictionary<NSString*, NSString*>* query =
      [NSMutableDictionary dictionary];
  for (NSURLQueryItem* item in callback_components.queryItems) {
    if (item.name && item.value) {
      query[item.name] = item.value;
    }
  }
  NSString* returned_state = query[@"state"];
  NSString* code = query[@"code"];
  NSString* error_code = query[@"error"];
  NSString* expected_state = patreon_oauth_state;
  NSString* verifier = patreon_pkce_verifier;
  const bool state_matches = [returned_state isEqualToString:expected_state];
  const bool callback_ok =
      state_matches && !error_code.length && code.length && verifier.length;

  SendPatreonCallbackResponse(
      patreon_client_fd, 200,
      BuildPatreonCallbackPage(callback_ok, false));

  patreon_oauth_state = nil;
  patreon_pkce_verifier = nil;
  StopPatreonCallbackServer();

  if (!state_matches) {
    patreon_state.pending = false;
    patreon_state.validating = false;
    patreon_state.error = "Patreon sign-in failed";
    NotifySponsorStateChanged();
    return;
  }
  if (error_code.length) {
    patreon_state.pending = false;
    patreon_state.validating = false;
    patreon_state.error = ToStdString(error_code);
    NotifySponsorStateChanged();
    return;
  }
  if (!code.length || !verifier.length) {
    patreon_state.pending = false;
    patreon_state.validating = false;
    patreon_state.error = "Patreon sign-in failed";
    NotifySponsorStateChanged();
    return;
  }
  patreon_state.pending = false;
  patreon_state.validating = true;
  patreon_state.signed_in = false;
  patreon_state.active = false;
  patreon_state.login.clear();
  patreon_state.error.clear();
  NotifySponsorStateChanged();
  ExchangePatreonCode(generation, code, verifier);
}

static bool StartPatreonCallbackServer(uint64_t generation) {
  int fd = socket(AF_INET, SOCK_STREAM, 0);
  if (fd < 0) {
    return false;
  }
  int one = 1;
  setsockopt(fd, SOL_SOCKET, SO_REUSEADDR, &one, sizeof(one));
  struct sockaddr_in address;
  memset(&address, 0, sizeof(address));
  address.sin_len = sizeof(address);
  address.sin_family = AF_INET;
  address.sin_port = htons(kPatreonCallbackPort);
  address.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
  if (bind(fd, reinterpret_cast<struct sockaddr*>(&address),
           sizeof(address)) != 0 ||
      listen(fd, 4) != 0) {
    close(fd);
    return false;
  }
  int flags = fcntl(fd, F_GETFL, 0);
  fcntl(fd, F_SETFL, flags | O_NONBLOCK);
  patreon_listen_fd = fd;

  NSTimer* poll_timer = [NSTimer
      timerWithTimeInterval:0.1
                    repeats:YES
                      block:^(NSTimer* timer) {
                        if (!patreon_state.pending ||
                            generation != patreon_generation) {
                          return;
                        }
                        PollPatreonCallback(generation);
                      }];
  patreon_poll_timer = poll_timer;
  [[NSRunLoop mainRunLoop] addTimer:poll_timer
                            forMode:NSRunLoopCommonModes];

  NSTimer* timeout_timer = [NSTimer
      timerWithTimeInterval:600.0
                    repeats:NO
                      block:^(NSTimer* timer) {
                        if (!patreon_state.pending ||
                            generation != patreon_generation) {
                          return;
                        }
                        StopPatreonCallbackServer();
                        patreon_pkce_verifier = nil;
                        patreon_oauth_state = nil;
                        patreon_state.pending = false;
                        patreon_state.validating = false;
                        patreon_state.error = "Patreon sign-in timed out";
                        NotifySponsorStateChanged();
                      }];
  patreon_timeout_timer = timeout_timer;
  [[NSRunLoop mainRunLoop] addTimer:timeout_timer
                            forMode:NSRunLoopCommonModes];
  return true;
}

static void StartPatreonSignIn() {
  if (patreon_state.pending) {
    return;
  }
  const uint64_t generation = ++patreon_generation;
  StopPatreonCallbackServer();
  patreon_pkce_verifier = nil;
  patreon_oauth_state = nil;
  ClearPatreonTokenStorage();
  patreon_state = ProviderState();
  patreon_state.pending = true;
  NotifySponsorStateChanged();
  RefreshSponsorAppearance();

  NSString* verifier = RandomURLSafeString(48);
  NSData* verifier_data = [verifier dataUsingEncoding:NSUTF8StringEncoding];
  unsigned char digest[CC_SHA256_DIGEST_LENGTH];
  CC_SHA256(verifier_data.bytes, static_cast<CC_LONG>(verifier_data.length),
            digest);
  NSString* challenge = Base64URLFromData(
      [NSData dataWithBytes:digest length:sizeof(digest)]);
  NSString* state = RandomURLSafeString(24);
  patreon_pkce_verifier = verifier;
  patreon_oauth_state = state;

  if (!StartPatreonCallbackServer(generation)) {
    patreon_pkce_verifier = nil;
    patreon_oauth_state = nil;
    patreon_state.pending = false;
    patreon_state.error = "could not start callback listener";
    NotifySponsorStateChanged();
    return;
  }

  NSURLComponents* components =
      [NSURLComponents componentsWithString:kPatreonAuthorizeURL];
  components.queryItems = @[
    [NSURLQueryItem queryItemWithName:@"response_type" value:@"code"],
    [NSURLQueryItem queryItemWithName:@"client_id" value:kPatreonClientID],
    [NSURLQueryItem queryItemWithName:@"redirect_uri"
                                value:kPatreonRedirectURI],
    [NSURLQueryItem queryItemWithName:@"scope"
                                value:@"identity identity.memberships"],
    [NSURLQueryItem queryItemWithName:@"state" value:state],
    [NSURLQueryItem queryItemWithName:@"code_challenge" value:challenge],
    [NSURLQueryItem queryItemWithName:@"code_challenge_method" value:@"S256"],
  ];
  NSURL* authorize_url = components.URL;
  if (!authorize_url ||
      ![[NSWorkspace sharedWorkspace] openURL:authorize_url]) {
    StopPatreonCallbackServer();
    patreon_pkce_verifier = nil;
    patreon_oauth_state = nil;
    patreon_state.pending = false;
    patreon_state.error = "could not open Patreon";
    NotifySponsorStateChanged();
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

namespace xe {
namespace ui {

void StartSponsorSupport() {
  if (sponsor_started) {
    return;
  }
  sponsor_started = true;
  LoadGitHubSession();
  LoadPatreonSession();
  RefreshSponsorAppearance();
  NotifySponsorStateChanged();
  if (github_state.signed_in &&
      (github_access_token.length || github_refresh_token.length)) {
    ValidateGitHub();
  }
  if (patreon_state.signed_in &&
      (patreon_access_token.length || patreon_refresh_token.length)) {
    ValidatePatreon();
  }
}

void SignInSponsorGitHub() {
  StartSponsorSupport();
  if (!github_state.pending) {
    StartGitHubSignIn();
  }
}

void SignOutSponsorGitHub() {
  StartSponsorSupport();
  ++github_generation;
  StopGitHubPolling();
  github_device_code = nil;
  ClearGitHubTokenStorage();
  github_state = ProviderState();
  NotifySponsorStateChanged();
  RefreshSponsorAppearance();
}

void SignInSponsorPatreon() {
  StartSponsorSupport();
  if (!patreon_state.pending) {
    StartPatreonSignIn();
  }
}

void SignOutSponsorPatreon() {
  StartSponsorSupport();
  ++patreon_generation;
  StopPatreonCallbackServer();
  patreon_pkce_verifier = nil;
  patreon_oauth_state = nil;
  ClearPatreonTokenStorage();
  patreon_state = ProviderState();
  NotifySponsorStateChanged();
  RefreshSponsorAppearance();
}

SponsorProviderInfo GetSponsorGitHubInfo() {
  SponsorProviderInfo info;
  info.pending = github_state.pending;
  info.validating = github_state.validating;
  info.signed_in = github_state.signed_in;
  info.active = github_state.active;
  info.login = github_state.login;
  info.user_code = github_state.user_code;
  info.error = github_state.error;
  return info;
}

SponsorProviderInfo GetSponsorPatreonInfo() {
  SponsorProviderInfo info;
  info.pending = patreon_state.pending;
  info.validating = patreon_state.validating;
  info.signed_in = patreon_state.signed_in;
  info.active = patreon_state.active;
  info.login = patreon_state.login;
  info.error = patreon_state.error;
  return info;
}

bool IsSponsorActive() { return SponsorIsActiveInternal(); }

uint64_t SponsorVersion() { return sponsor_version; }

}  // namespace ui
}  // namespace xe

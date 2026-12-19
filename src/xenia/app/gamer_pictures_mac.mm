/**
 ******************************************************************************
 * Xenia : Xbox 360 Emulator Research Project                                 *
 ******************************************************************************
 * Copyright 2026 Xenia Canary. All rights reserved.                          *
 * Released under the BSD license - see LICENSE in the root for more details. *
 ******************************************************************************
 */

#include "xenia/app/gamer_pictures_mac.h"

#import <CommonCrypto/CommonDigest.h>
#import <AppKit/AppKit.h>
#import <Foundation/Foundation.h>

#include <algorithm>
#include <cctype>
#include <cstring>
#include <fstream>
#include <map>
#include <regex>
#include <set>
#include <system_error>
#include <vector>

#include "third_party/fmt/include/fmt/format.h"
#include "third_party/tomlplusplus/toml.hpp"
#include "xenia/base/filesystem.h"
#include "xenia/base/logging.h"

namespace xe {
namespace app {
namespace gamer_pictures {

const char* const kCollectionName = "Xbox 360 Profile Picture Collection";
const char* const kSite = "the Internet Archive";
const int64_t kDownloadBytes = 26719913;

namespace {

constexpr const char* kUrl =
    "https://archive.org/download/xbox-360-profile-picture-collection-webp/"
    "Xbox%20360%20Profile%20Picture%20Collection%20%28WebP%29.zip";
// As the archive publishes it (archive.org/metadata/...); a different file
// is refused.
constexpr const char* kSha1 = "8bbe802e4b23d6092a1e5207d19f8d89f69608e2";
constexpr const char* kIndexFile = "gamer_pictures.toml";

std::string Lower(std::string text) {
  std::transform(text.begin(), text.end(), text.begin(),
                 [](unsigned char c) { return char(std::tolower(c)); });
  return text;
}

std::string Sha1Hex(const std::filesystem::path& path) {
  CC_SHA1_CTX context;
  CC_SHA1_Init(&context);
  std::ifstream file(path, std::ios::binary);
  std::vector<char> chunk(1 << 20);
  while (file) {
    file.read(chunk.data(), std::streamsize(chunk.size()));
    if (file.gcount() > 0) {
      CC_SHA1_Update(&context, chunk.data(), CC_LONG(file.gcount()));
    }
  }
  unsigned char digest[CC_SHA1_DIGEST_LENGTH];
  CC_SHA1_Final(digest, &context);
  std::string out;
  for (unsigned char byte : digest) {
    out += fmt::format("{:02x}", byte);
  }
  return out;
}

std::string JsonString(const std::string& text) {
  std::string out = "\"";
  for (unsigned char c : text) {
    if (c == '"' || c == '\\') {
      out += '\\';
      out += char(c);
    } else if (c < 0x20) {
      out += fmt::format("\\u{:04x}", c);
    } else {
      out += char(c);
    }
  }
  return out + "\"";
}

// The index for the page (gamer_pictures.json), from the TOML one.
void WriteJsonIndex(const std::filesystem::path& storage_root,
                    const toml::table& index) {
  std::string json = "[";
  bool first = true;
  if (auto* titles = index["title"].as_array()) {
    for (const auto& item : *titles) {
      const toml::table* title = item.as_table();
      if (!title) continue;
      json += first ? "\n" : ",\n";
      first = false;
      json += "{\"id\":" + JsonString((*title)["id"].value_or<std::string>("")) +
              ",\"name\":" + JsonString((*title)["name"].value_or<std::string>("")) +
              ",\"pictures\":[";
      bool first_key = true;
      if (auto* pictures = (*title)["pictures"].as_array()) {
        for (const auto& key : *pictures) {
          json += (first_key ? "" : ",") + JsonString(key.value_or<std::string>(""));
          first_key = false;
        }
      }
      json += "]}";
    }
  }
  json += "\n]\n";
  std::ofstream(storage_root / "gamer_pictures.json", std::ios::trunc) << json;
}

NSString* ToNS(const std::filesystem::path& path) {
  return [NSString stringWithUTF8String:xe::path_to_utf8(path).c_str()];
}

// Unpacks the zip, validates and copies each 64x64 WebP picture into XAM's
// gamer-picture folders, and writes the index.
std::string Install(const std::filesystem::path& zip,
                    const std::filesystem::path& work,
                    const std::filesystem::path& storage_root,
                    const std::filesystem::path& content_root,
                    Summary* summary) {
  if (Sha1Hex(zip) != kSha1) {
    return "the download is not the expected collection";
  }
  std::error_code ec;
  const std::filesystem::path unpacked = work / "unpacked";
  std::filesystem::remove_all(unpacked, ec);
  std::filesystem::create_directories(unpacked, ec);
  NSTask* task = [[NSTask alloc] init];
  task.executableURL = [NSURL fileURLWithPath:@"/usr/bin/ditto"];
  task.arguments = @[ @"-x", @"-k", ToNS(zip), ToNS(unpacked) ];
  if (![task launchAndReturnError:nil]) {
    return "could not unpack the download";
  }
  [task waitUntilExit];
  if (task.terminationStatus != 0) {
    return "the download is not a readable zip";
  }

  std::ifstream manifest_file(unpacked / "gamer_pictures.toml");
  if (!manifest_file) {
    return "the download has no gamer pictures index";
  }
  toml::table manifest;
  try {
    manifest = toml::parse(manifest_file);
  } catch (const toml::parse_error&) {
    return "the gamer pictures index is invalid";
  }
  auto* manifest_titles = manifest["title"].as_array();
  if (!manifest_titles || manifest_titles->empty()) {
    return "no gamer pictures were found in the download";
  }

  // XAM's folder for gamer pictures (xam_user.cc).
  const std::filesystem::path pictures_root =
      content_root / "0000000000000000" / "FFFE07D1" / "00020000";
  const std::regex title_id_re("^[0-9a-fA-F]{8}$");
  const std::regex picture_key_re("^[0-9a-fA-F]{24}$");

  struct Title {
    std::string name;
    std::set<std::string> keys;
  };
  std::map<std::string, Title> titles;
  for (const auto& item : *manifest_titles) {
    const toml::table* title = item.as_table();
    if (!title) continue;
    const std::string id = (*title)["id"].value_or<std::string>("");
    if (!std::regex_match(id, title_id_re)) continue;
    const std::string name = (*title)["name"].value_or<std::string>("");
    auto* manifest_keys = (*title)["pictures"].as_array();
    if (!manifest_keys) continue;
    const std::filesystem::path folder = pictures_root / id;
    for (const auto& key_item : *manifest_keys) {
      const std::string key = key_item.value_or<std::string>("");
      if (!std::regex_match(key, picture_key_re)) continue;
      const std::filesystem::path source =
          unpacked / "pictures" / id / fmt::format("64_{}.webp", key);
      std::ifstream in(source, std::ios::binary);
      if (!in) {
        return "the download is incomplete";
      }
      std::vector<uint8_t> data((std::istreambuf_iterator<char>(in)),
                                std::istreambuf_iterator<char>());
      if (WebpSize(data) != std::pair<uint32_t, uint32_t>(64, 64)) {
        return "a gamer picture in the download is not a 64x64 WebP";
      }
      std::filesystem::create_directories(folder, ec);
      const std::filesystem::path destination =
          folder / fmt::format("64_{}.webp", key);
      std::ofstream out(destination, std::ios::binary | std::ios::trunc);
      if (!out) {
        return "could not save a gamer picture";
      }
      out.write(reinterpret_cast<const char*>(data.data()),
                std::streamsize(data.size()));
      if (!out) {
        return "could not save a gamer picture";
      }
      // Drop any 64x64 PNG left by the older package-based collection.
      std::error_code legacy_ec;
      std::filesystem::remove(folder / fmt::format("64_{}.png", key),
                              legacy_ec);
      summary->bytes += data.size();
      Title& entry = titles[id];
      if (entry.name.empty()) entry.name = name;
      entry.keys.insert(key);
    }
  }
  std::filesystem::remove_all(unpacked, ec);
  if (titles.empty()) {
    return "no gamer pictures were found in the download";
  }

  toml::array list;
  for (const auto& [id, title] : titles) {
    toml::array keys;
    for (const auto& key : title.keys) keys.push_back(key);
    toml::table entry;
    entry.insert("id", id);
    entry.insert("name", title.name);
    entry.insert("pictures", std::move(keys));
    list.push_back(std::move(entry));
    summary->pictures += uint32_t(title.keys.size());
  }
  summary->titles = uint32_t(titles.size());
  toml::table index;
  index.insert("source", kUrl);
  index.insert("format", "webp");
  index.insert("title", std::move(list));
  std::ofstream(storage_root / kIndexFile, std::ios::trunc) << index;
  WriteJsonIndex(storage_root, index);
  XELOGI("Gamer pictures: installed {} pictures from {} titles",
         summary->pictures, summary->titles);
  return std::string();
}

}  // namespace

// A PNG's width and height from its header, or 0x0 if it isn't one.
std::pair<uint32_t, uint32_t> PngSize(const std::vector<uint8_t>& data) {
  static constexpr uint8_t kSignature[] = {0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A};
  if (data.size() < 24 || std::memcmp(data.data(), kSignature, 8) != 0) {
    return {0, 0};
  }
  auto be32 = [&](size_t at) {
    return uint32_t(data[at]) << 24 | uint32_t(data[at + 1]) << 16 |
           uint32_t(data[at + 2]) << 8 | uint32_t(data[at + 3]);
  };
  return {be32(16), be32(20)};
}

// A WebP's width and height from its header, or 0x0 if it isn't one.
std::pair<uint32_t, uint32_t> WebpSize(const std::vector<uint8_t>& data) {
  if (data.size() < 30 || std::memcmp(data.data(), "RIFF", 4) != 0 ||
      std::memcmp(data.data() + 8, "WEBP", 4) != 0) {
    return {0, 0};
  }
  const uint8_t* chunk = data.data() + 12;
  auto le16 = [](const uint8_t* p) {
    return uint32_t(p[0]) | uint32_t(p[1]) << 8;
  };
  auto le24 = [](const uint8_t* p) {
    return uint32_t(p[0]) | uint32_t(p[1]) << 8 | uint32_t(p[2]) << 16;
  };
  if (std::memcmp(chunk, "VP8X", 4) == 0) {
    return {le24(chunk + 12) + 1, le24(chunk + 15) + 1};
  }
  if (std::memcmp(chunk, "VP8L", 4) == 0) {
    if (data.size() < 25 || chunk[8] != 0x2f) return {0, 0};
    const uint32_t bits = uint32_t(chunk[9]) | uint32_t(chunk[10]) << 8 |
                          uint32_t(chunk[11]) << 16 |
                          uint32_t(chunk[12]) << 24;
    return {(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1};
  }
  if (std::memcmp(chunk, "VP8 ", 4) == 0) {
    if (data.size() < 30 || chunk[11] != 0x9d || chunk[12] != 0x01 ||
        chunk[13] != 0x2a) {
      return {0, 0};
    }
    return {le16(chunk + 14) & 0x3fff, le16(chunk + 16) & 0x3fff};
  }
  return {0, 0};
}

std::vector<uint8_t> PictureAsPng64(const std::vector<uint8_t>& data) {
  if (PngSize(data) == std::pair<uint32_t, uint32_t>(64, 64)) {
    return data;
  }
  if (WebpSize(data) != std::pair<uint32_t, uint32_t>(64, 64)) {
    return {};
  }
  std::vector<uint8_t> out;
  @autoreleasepool {
    NSData* input = [NSData dataWithBytes:data.data() length:data.size()];
    NSBitmapImageRep* image = [NSBitmapImageRep imageRepWithData:input];
    if (!image || image.pixelsWide != 64 || image.pixelsHigh != 64) {
      return {};
    }
    NSData* png =
        [image representationUsingType:NSBitmapImageFileTypePNG properties:@{}];
    if (!png.length) {
      return {};
    }
    out.assign(static_cast<const uint8_t*>(png.bytes),
               static_cast<const uint8_t*>(png.bytes) + png.length);
  }
  return out;
}

std::vector<uint8_t> SmallPicture(const std::vector<uint8_t>& png64) {
  if (PngSize(png64) != std::pair<uint32_t, uint32_t>(64, 64)) return {};
  std::vector<uint8_t> out;
  @autoreleasepool {
    NSData* data = [NSData dataWithBytes:png64.data() length:png64.size()];
    NSBitmapImageRep* source = [NSBitmapImageRep imageRepWithData:data];
    if (!source.CGImage) return {};
    CGColorSpaceRef space = CGColorSpaceCreateDeviceRGB();
    CGContextRef context = CGBitmapContextCreate(
        nullptr, 32, 32, 8, 32 * 4, space,
        uint32_t(kCGImageAlphaPremultipliedLast) | uint32_t(kCGBitmapByteOrder32Big));
    CGColorSpaceRelease(space);
    if (!context) return {};
    CGContextSetInterpolationQuality(context, kCGInterpolationHigh);
    CGContextDrawImage(context, CGRectMake(0, 0, 32, 32), source.CGImage);
    CGImageRef scaled = CGBitmapContextCreateImage(context);
    CGContextRelease(context);
    if (!scaled) return {};
    NSBitmapImageRep* small = [[NSBitmapImageRep alloc] initWithCGImage:scaled];
    CGImageRelease(scaled);
    NSData* encoded = [small representationUsingType:NSBitmapImageFileTypePNG properties:@{}];
    out.assign(static_cast<const uint8_t*>(encoded.bytes),
               static_cast<const uint8_t*>(encoded.bytes) + encoded.length);
  }
  return out;
}

std::filesystem::path Folder(const std::filesystem::path& content_root) {
  return content_root / "0000000000000000" / "FFFE07D1" / "00020000";
}

namespace {
// Each picture an install recorded: its title and key.
template <typename Visit>
bool ForEachIndexed(const std::filesystem::path& storage_root, Visit visit) {
  std::ifstream file(storage_root / kIndexFile);
  if (!file.is_open()) return false;
  try {
    toml::table index = toml::parse(file);
    if (auto* titles = index["title"].as_array()) {
      for (const auto& item : *titles) {
        const toml::table* title = item.as_table();
        if (!title) continue;
        const std::string id = (*title)["id"].value_or<std::string>("");
        if (id.size() != 8) continue;
        if (auto* pictures = (*title)["pictures"].as_array()) {
          for (const auto& key : *pictures) {
            const std::string k = key.value_or<std::string>("");
            if (k.empty()) continue;
            visit(id, k);
          }
        }
      }
    }
    return true;
  } catch (const toml::parse_error&) {
    return false;
  }
}
}  // namespace

std::string Remove(const std::filesystem::path& storage_root,
                   const std::filesystem::path& content_root) {
  std::set<std::string> titles;
  std::error_code ec;
  size_t removed = 0;
  const bool read = ForEachIndexed(storage_root, [&](const std::string& id, const std::string& key) {
    titles.insert(id);
    const std::filesystem::path folder = Folder(content_root) / id;
    if (std::filesystem::remove(folder / fmt::format("64_{}.webp", key), ec)) {
      ++removed;
    }
    if (std::filesystem::remove(folder / fmt::format("64_{}.png", key), ec)) {
      ++removed;
    }
  });
  if (!read) return "there is no download to delete";
  // Title folders left empty go too; ones holding awarded pictures stay.
  for (const auto& id : titles) {
    const std::filesystem::path folder = Folder(content_root) / id;
    if (std::filesystem::is_empty(folder, ec)) std::filesystem::remove(folder, ec);
  }
  std::filesystem::remove(storage_root / kIndexFile, ec);
  std::filesystem::remove(storage_root / "gamer_pictures.json", ec);
  XELOGI("Gamer pictures: deleted {} pictures from {} titles", removed,
         titles.size());
  return std::string();
}

std::optional<Summary> Installed(const std::filesystem::path& storage_root,
                                 const std::filesystem::path& content_root) {
  std::ifstream file(storage_root / kIndexFile);
  if (!file.is_open()) return std::nullopt;
  try {
    toml::table index = toml::parse(file);
    // A PNG/package-era index is obsolete; the page offers the WebP download
    // again instead of showing broken picture paths.
    if (index["format"].value_or<std::string>("") != "webp") {
      return std::nullopt;
    }
    std::error_code ec;
    if (!std::filesystem::exists(storage_root / "gamer_pictures.json", ec)) {
      WriteJsonIndex(storage_root, index);
    }
    Summary summary;
    if (auto* titles = index["title"].as_array()) {
      for (const auto& item : *titles) {
        const toml::table* title = item.as_table();
        if (!title) continue;
        ++summary.titles;
        if (auto* pictures = (*title)["pictures"].as_array()) {
          summary.pictures += uint32_t(pictures->size());
        }
      }
    }
    ForEachIndexed(storage_root, [&](const std::string& id, const std::string& key) {
      const auto size = std::filesystem::file_size(
          Folder(content_root) / id / fmt::format("64_{}.webp", key), ec);
      if (!ec) summary.bytes += size;
    });
    return summary.titles ? std::optional<Summary>(summary) : std::nullopt;
  } catch (const toml::parse_error&) {
    return std::nullopt;
  }
}

}  // namespace gamer_pictures
}  // namespace app
}  // namespace xe

// The download's delegate: reports progress, keeps the file NSURLSession
// hands over, and installs it once the transfer ends.
@interface XeniaGamerPicturesDownload : NSObject <NSURLSessionDownloadDelegate> {
 @public
  std::filesystem::path storage_root;
  std::filesystem::path content_root;
  std::filesystem::path work;
  std::shared_ptr<xe::app::gamer_pictures::Progress> progress;
  std::function<void(std::string, xe::app::gamer_pictures::Summary)> done;
  std::string failure;
  bool kept;
}
@end

@implementation XeniaGamerPicturesDownload
- (void)URLSession:(NSURLSession*)session
                 downloadTask:(NSURLSessionDownloadTask*)task
                 didWriteData:(int64_t)written
            totalBytesWritten:(int64_t)total_written
    totalBytesExpectedToWrite:(int64_t)expected {
  progress->received = total_written;
  progress->total = expected > 0 ? expected : xe::app::gamer_pictures::kDownloadBytes;
}
- (void)URLSession:(NSURLSession*)session
                 downloadTask:(NSURLSessionDownloadTask*)task
    didFinishDownloadingToURL:(NSURL*)location {
  // The file is gone once this returns: move it now.
  NSInteger status = [task.response isKindOfClass:NSHTTPURLResponse.class]
                         ? ((NSHTTPURLResponse*)task.response).statusCode
                         : 0;
  if (status != 200) {
    failure = "the server answered " + std::to_string(status);
    return;
  }
  std::error_code ec;
  std::filesystem::create_directories(work, ec);
  const std::filesystem::path zip = work / "collection.zip";
  std::filesystem::remove(zip, ec);
  NSError* error = nil;
  if ([NSFileManager.defaultManager moveItemAtURL:location
                                            toURL:[NSURL fileURLWithPath:xe::app::gamer_pictures::ToNS(zip)]
                                            error:&error]) {
    kept = true;
  } else {
    failure = "could not keep the download";
  }
}
- (void)URLSession:(NSURLSession*)session
                    task:(NSURLSessionTask*)task
    didCompleteWithError:(NSError*)error {
  if (error) {
    failure = error.localizedDescription.UTF8String;
  }
  XeniaGamerPicturesDownload* me = self;
  dispatch_async(dispatch_get_global_queue(QOS_CLASS_UTILITY, 0), ^{
    xe::app::gamer_pictures::Summary summary;
    std::string result = me->failure;
    if (result.empty() && !me->kept) result = "the download did not arrive";
    if (result.empty()) {
      me->progress->installing = true;
      result = xe::app::gamer_pictures::Install(
          me->work / "collection.zip", me->work, me->storage_root,
          me->content_root, &summary);
    }
    std::error_code ec;
    std::filesystem::remove_all(me->work, ec);
    me->progress->installing = false;
    if (!result.empty()) XELOGW("Gamer pictures: {}", result);
    me->done(result, summary);
  });
}
@end

namespace xe {
namespace app {
namespace gamer_pictures {

void Download(const std::filesystem::path& storage_root,
              const std::filesystem::path& content_root,
              std::shared_ptr<Progress> progress,
              std::function<void(std::string error, Summary summary)> done) {
  progress->received = 0;
  progress->total = kDownloadBytes;
  progress->installing = false;
  XeniaGamerPicturesDownload* delegate = [[XeniaGamerPicturesDownload alloc] init];
  delegate->storage_root = storage_root;
  delegate->content_root = content_root;
  delegate->work = storage_root / "gamer_pictures.download";
  delegate->progress = progress;
  delegate->done = std::move(done);
  delegate->kept = false;
  NSURLSession* session =
      [NSURLSession sessionWithConfiguration:NSURLSessionConfiguration.defaultSessionConfiguration
                                    delegate:delegate
                               delegateQueue:nil];
  XELOGI("Gamer pictures: downloading {}", kUrl);
  [[session downloadTaskWithURL:[NSURL URLWithString:@(kUrl)]] resume];
  // The session keeps the delegate until the task ends.
  [session finishTasksAndInvalidate];
}

}  // namespace gamer_pictures
}  // namespace app
}  // namespace xe

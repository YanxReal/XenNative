#include <array>
#include <cstdint>
#include <cstring>
#include <string>
#include <vector>

#include "third_party/catch/include/catch.hpp"
#include "third_party/crypto/TinySHA1.hpp"
#include "third_party/crypto/des/des.h"
#include "third_party/crypto/sha256.h"
#include "xenia/kernel/xboxkrnl/xecrypt_rsa.h"

extern "C" {
#include "third_party/FFmpeg/libavutil/md5.h"
#include "third_party/FFmpeg/libavutil/mem.h"
}

namespace {

// Mirrors the XeCryptHmacShaInit/Update/Final construction in
// xboxkrnl_crypt.cc after the whole-block pad fix: the pads cover the full
// 64-byte block, and a key longer than one block is truncated to it.
void HmacSha1(const uint8_t* key, size_t key_size, const uint8_t* data,
              size_t data_size, uint8_t out[20]) {
  const size_t key_len = key_size > 64 ? 64 : key_size;
  std::array<uint8_t, 64> kpad_i = {};
  std::array<uint8_t, 64> kpad_o = {};
  std::memcpy(kpad_i.data(), key, key_len);
  std::memcpy(kpad_o.data(), key, key_len);
  for (size_t i = 0; i < kpad_i.size(); i++) {
    kpad_i[i] ^= 0x36;
    kpad_o[i] ^= 0x5C;
  }

  sha1::SHA1 inner;
  inner.processBytes(kpad_i.data(), kpad_i.size());
  if (data_size) {
    inner.processBytes(data, data_size);
  }
  uint8_t inner_digest[20];
  inner.finalize(inner_digest);

  sha1::SHA1 outer;
  outer.processBytes(kpad_o.data(), kpad_o.size());
  outer.processBytes(inner_digest, sizeof(inner_digest));
  outer.finalize(out);
}

// Exact fold from XeCryptDesParity_entry: parity is computed from the upper
// 7 bits only so bytes with bit 0 set get the right odd-parity bit.
uint8_t DesParityByte(uint8_t b) {
  uint8_t parity = b & 0xFE;
  parity ^= parity >> 4;
  parity ^= parity >> 2;
  parity ^= parity >> 1;
  return (b & 0xFE) | (~parity & 1);
}

std::string ToHex(const uint8_t* data, size_t size) {
  static const char* kHex = "0123456789abcdef";
  std::string out;
  out.reserve(size * 2);
  for (size_t i = 0; i < size; i++) {
    out += kHex[data[i] >> 4];
    out += kHex[data[i] & 0xF];
  }
  return out;
}

}  // namespace

TEST_CASE("XCrypt_SHA1_known_answers", "[crypt]") {
  // FIPS 180-4 vectors, same primitive XeCryptSha* is built on.
  {
    sha1::SHA1 sha;
    sha.processBytes("abc", 3);
    uint8_t digest[20];
    sha.finalize(digest);
    REQUIRE(ToHex(digest, sizeof(digest)) ==
            "a9993e364706816aba3e25717850c26c9cd0d89d");
  }
  {
    sha1::SHA1 sha;
    uint8_t digest[20];
    sha.finalize(digest);
    REQUIRE(ToHex(digest, sizeof(digest)) ==
            "da39a3ee5e6b4b0d3255bfef95601890afd80709");
  }
}

TEST_CASE("XCrypt_SHA256_known_answers", "[crypt]") {
  // FIPS 180-4 vectors, same primitive XeCryptSha256 is built on.
  {
    sha256::SHA256 sha;
    sha.add("abc", 3);
    uint8_t hash[32];
    sha.getHash(hash);
    REQUIRE(ToHex(hash, sizeof(hash)) ==
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015"
            "ad");
  }
  {
    sha256::SHA256 sha;
    uint8_t hash[32];
    sha.getHash(hash);
    REQUIRE(ToHex(hash, sizeof(hash)) ==
            "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b8"
            "55");
  }
}

TEST_CASE("XCrypt_HMAC_SHA1_rfc2202_case1", "[crypt]") {
  // RFC 2202 2.1: key = 20 x 0x0b, data = "Hi There".
  const uint8_t key[20] = {0x0b, 0x0b, 0x0b, 0x0b, 0x0b, 0x0b, 0x0b,
                           0x0b, 0x0b, 0x0b, 0x0b, 0x0b, 0x0b, 0x0b,
                           0x0b, 0x0b, 0x0b, 0x0b, 0x0b, 0x0b};
  const char* data = "Hi There";
  uint8_t out[20];
  HmacSha1(key, sizeof(key), reinterpret_cast<const uint8_t*>(data),
           std::strlen(data), out);
  REQUIRE(ToHex(out, sizeof(out)) ==
          "b617318655057264e28bc0b6fb378c8ef146be00");
}

TEST_CASE("XCrypt_DES_parity_odd_and_bit0", "[crypt]") {
  // Every output byte must carry odd parity, including inputs with bit 0
  // set (the old DES::set_parity path miscounted those).
  for (uint32_t v = 0; v < 256; v++) {
    const uint8_t out = DesParityByte(static_cast<uint8_t>(v));
    // Upper 7 bits pass through untouched.
    REQUIRE((out & 0xFE) == (v & 0xFE));
    // Total popcount is odd.
    uint32_t bits = 0;
    for (uint32_t b = out; b; b >>= 1) {
      bits += b & 1;
    }
    REQUIRE((bits & 1) == 1);
  }
  // Spot checks (independently computed reference values).
  REQUIRE(DesParityByte(0x00) == 0x01);
  REQUIRE(DesParityByte(0x01) == 0x01);
  REQUIRE(DesParityByte(0x02) == 0x02);
  REQUIRE(DesParityByte(0xFF) == 0xFE);
  REQUIRE(DesParityByte(0x55) == 0x54);
  REQUIRE(DesParityByte(0x13) == 0x13);
}

namespace {

// Mirrors XeCryptHmacMd5_entry: pads cover the whole block and a longer key
// is truncated to its first block, like XeCryptHmacSha.
void HmacMd5(const uint8_t* key, size_t key_size, const uint8_t* data,
             size_t data_size, uint8_t out[16]) {
  const size_t key_len = key_size > 64 ? 64 : key_size;
  uint8_t kpad_i[0x40];
  uint8_t kpad_o[0x40];
  std::memset(kpad_i, 0x36, 0x40);
  std::memset(kpad_o, 0x5C, 0x40);
  for (size_t i = 0; i < key_len; i++) {
    kpad_i[i] ^= key[i];
    kpad_o[i] ^= key[i];
  }

  AVMD5* md5 = av_md5_alloc();
  av_md5_init(md5);
  av_md5_update(md5, kpad_i, sizeof(kpad_i));
  if (data_size) {
    av_md5_update(md5, data, data_size);
  }
  uint8_t digest[16];
  av_md5_final(md5, digest);
  av_md5_init(md5);
  av_md5_update(md5, kpad_o, sizeof(kpad_o));
  av_md5_update(md5, digest, sizeof(digest));
  av_md5_final(md5, digest);
  av_free(md5);

  std::memcpy(out, digest, 16);
}

uint64_t LoadBe64(const uint8_t* p) {
  uint64_t v = 0;
  for (int i = 0; i < 8; i++) {
    v = (v << 8) | p[i];
  }
  return v;
}

void StoreBe64(uint8_t* p, uint64_t v) {
  for (int i = 7; i >= 0; i--) {
    p[i] = v & 0xFF;
    v >>= 8;
  }
}

// Mirrors the XeCryptDesCbc_entry chaining over a 128-byte subkey tab.
void DesCbc(const uint64_t* keytab, const uint8_t* in, uint32_t size,
            uint8_t* out, uint64_t* feed, bool encrypt) {
  DES des(const_cast<uint64_t*>(keytab));
  uint64_t last_block = *feed;
  for (uint32_t i = 0; i < size / 8; i++) {
    uint64_t block = LoadBe64(in + i * 8);
    if (encrypt) {
      last_block = des.encrypt(block ^ last_block);
      StoreBe64(out + i * 8, last_block);
    } else {
      StoreBe64(out + i * 8, des.decrypt(block) ^ last_block);
      last_block = block;
    }
  }
  *feed = last_block;
}

// Mirrors XeCryptRotSum: the sum[3] borrow check compares the wrapped value,
// exactly as the console code does.
void RotSum(const uint8_t* data, uint32_t size, uint64_t sum[4]) {
  for (uint32_t i = 0; i < size / 8; i++) {
    const uint64_t value = LoadBe64(data + i * 8);
    sum[1] += value;
    sum[3] -= value;
    if (sum[1] < value) {
      sum[0]++;
    }
    if (sum[3] > value) {
      sum[2]--;
    }
    uint64_t r1 = sum[1];
    uint64_t r3 = sum[3];
    sum[1] = (r1 << 29) | (r1 >> 35);
    sum[3] = (r3 << 31) | (r3 >> 33);
  }
}

void RotSumSha(const uint8_t* inp_1, size_t inp_1_size, const uint8_t* inp_2,
               size_t inp_2_size, uint8_t out[20]) {
  uint64_t sum[4] = {};
  RotSum(inp_1, static_cast<uint32_t>(inp_1_size), sum);
  RotSum(inp_2, static_cast<uint32_t>(inp_2_size), sum);

  uint8_t rotsum[32];
  uint8_t not_rotsum[32];
  for (int i = 0; i < 4; i++) {
    StoreBe64(rotsum + i * 8, sum[i]);
    StoreBe64(not_rotsum + i * 8, ~sum[i]);
  }

  sha1::SHA1 sha;
  sha.processBytes(rotsum, sizeof(rotsum));
  sha.processBytes(rotsum, sizeof(rotsum));
  if (inp_1_size) {
    sha.processBytes(inp_1, inp_1_size);
  }
  if (inp_2_size) {
    sha.processBytes(inp_2, inp_2_size);
  }
  sha.processBytes(not_rotsum, sizeof(not_rotsum));
  sha.processBytes(not_rotsum, sizeof(not_rotsum));
  sha.finalize(out);
}

// Mirrors XeCryptPkcs1Format: PKCS #1 v1.5 block for a SHA-1 hash stored as
// a little-endian number.
void Pkcs1Format(const uint8_t* hash, uint32_t format, uint8_t* sig,
                 uint32_t sig_size) {
  static constexpr uint8_t kDigestInfo0[] = {0x14, 0x04, 0x00, 0x05, 0x1A, 0x02,
                                             0x03, 0x0E, 0x2B, 0x05, 0x06, 0x09,
                                             0x30, 0x21, 0x30, 0x00};
  static constexpr uint8_t kDigestInfo1[] = {0x14, 0x04, 0x1A, 0x02, 0x03,
                                             0x0E, 0x2B, 0x05, 0x06, 0x07,
                                             0x30, 0x1F, 0x30, 0x00};

  std::memset(sig, 0xFF, sig_size);
  if (sig_size < 39 || sig_size > 512) {
    return;
  }
  sig[sig_size - 1] = 0;
  sig[sig_size - 2] = 1;
  for (int i = 0; i < 0x14; i++) {
    sig[i] = hash[0x14 - 1 - i];
  }
  switch (format) {
    case 0:
      std::copy(std::begin(kDigestInfo0), std::end(kDigestInfo0), sig + 0x14);
      break;
    case 1:
      std::copy(std::begin(kDigestInfo1), std::end(kDigestInfo1), sig + 0x14);
      break;
    case 2:
      sig[0x14] = 0;
      break;
  }
}

uint32_t Pkcs1DetectFormat(const uint8_t* sig) {
  if (sig[0x16] != 0) {
    return sig[0x16] == 0x1A ? 1 : 2;
  }
  return 0;
}

// Mirrors XeCryptBnQwNeModInv_entry: 2-adic Newton iteration.
uint64_t ModInv(uint64_t input) {
  uint64_t intermediate = input;
  uint64_t result = (intermediate * 3) ^ 2;
  intermediate = 1 - (result * intermediate);
  for (uint32_t i = 5; i < 32; i <<= 1) {
    result = result * (intermediate + 1);
    intermediate = intermediate * intermediate;
  }
  return result * (intermediate + 1);
}

// Mirrors XeCryptBnQwNeModMul_entry: Montgomery multiplication.
void ModMul(const uint64_t* a, const uint64_t* b, uint64_t* out, uint64_t inv,
            const uint64_t* modulus, uint32_t n) {
  using xecrypt::bignum::u128;
  using xecrypt::bignum::u128_add;
  using xecrypt::bignum::u128_from;
  using xecrypt::bignum::u128_mul64;

  if (!n) {
    return;
  }
  std::vector<uint64_t> ab(n), mn(n);
  for (uint32_t i = 0; i < n; i++) {
    uint64_t bi = b[i];
    uint64_t m = (ab[0] - mn[0] + bi * a[0]) * inv;
    uint64_t ab_carry = 0, mn_carry = 0;
    for (uint32_t j = 0; j < n; j++) {
      u128 t = u128_add(u128_add(u128_mul64(bi, a[j]), ab[j]), ab_carry);
      u128 u = u128_add(u128_add(u128_mul64(m, modulus[j]), mn[j]), mn_carry);
      if (j) {
        ab[j - 1] = t.lo;
        mn[j - 1] = u.lo;
      }
      ab_carry = t.hi;
      mn_carry = u.hi;
    }
    ab[n - 1] = ab_carry;
    mn[n - 1] = mn_carry;
  }
  bool greater = false;
  for (uint32_t i = n; i-- > 0;) {
    if (ab[i] != mn[i]) {
      greater = ab[i] > mn[i];
      break;
    }
  }
  uint64_t carry = 0, borrow = 0;
  for (uint32_t i = 0; i < n; i++) {
    u128 sum =
        u128_add(u128_add(u128_from(ab[i]), greater ? 0 : modulus[i]), carry);
    carry = sum.hi;
    uint64_t diff = sum.lo - mn[i];
    uint64_t next_borrow = (sum.lo < mn[i]) || (diff < borrow);
    out[i] = diff - borrow;
    borrow = next_borrow;
  }
}

}  // namespace

TEST_CASE("XCrypt_HMAC_MD5_rfc2202", "[crypt]") {
  // RFC 2202 section 3 cases 1-3, same construction as XeCryptHmacMd5.
  {
    const uint8_t key[16] = {0x0b, 0x0b, 0x0b, 0x0b, 0x0b, 0x0b, 0x0b, 0x0b,
                             0x0b, 0x0b, 0x0b, 0x0b, 0x0b, 0x0b, 0x0b, 0x0b};
    uint8_t out[16];
    HmacMd5(key, sizeof(key), reinterpret_cast<const uint8_t*>("Hi There"), 8,
            out);
    REQUIRE(ToHex(out, sizeof(out)) == "9294727a3638bb1c13f48ef8158bfc9d");
  }
  {
    uint8_t out[16];
    HmacMd5(reinterpret_cast<const uint8_t*>("Jefe"), 4,
            reinterpret_cast<const uint8_t*>("what do ya want for nothing?"),
            28, out);
    REQUIRE(ToHex(out, sizeof(out)) == "750c783e6ab0b503eaa86e310a5db738");
  }
  {
    const uint8_t key[16] = {0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa,
                             0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa};
    const uint8_t data[50] = {
        0xdd, 0xdd, 0xdd, 0xdd, 0xdd, 0xdd, 0xdd, 0xdd, 0xdd, 0xdd,
        0xdd, 0xdd, 0xdd, 0xdd, 0xdd, 0xdd, 0xdd, 0xdd, 0xdd, 0xdd,
        0xdd, 0xdd, 0xdd, 0xdd, 0xdd, 0xdd, 0xdd, 0xdd, 0xdd, 0xdd,
        0xdd, 0xdd, 0xdd, 0xdd, 0xdd, 0xdd, 0xdd, 0xdd, 0xdd, 0xdd,
        0xdd, 0xdd, 0xdd, 0xdd, 0xdd, 0xdd, 0xdd, 0xdd, 0xdd, 0xdd};
    uint8_t out[16];
    HmacMd5(key, sizeof(key), data, sizeof(data), out);
    REQUIRE(ToHex(out, sizeof(out)) == "56be34521d144c88dbb8c733f0e8b3f6");
  }
  // Console behavior: a key longer than one block is truncated to it, not
  // hashed (differs from standard HMAC for long keys).
  {
    const uint8_t key[80] = {
        0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa,
        0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa,
        0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa,
        0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa,
        0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa,
        0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa,
        0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa,
        0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa};
    const char* data =
        "Test Using Larger Than Block-Size Key and Larger Than One "
        "Block-Size Data";
    uint8_t out[16];
    HmacMd5(key, sizeof(key), reinterpret_cast<const uint8_t*>(data),
            std::strlen(data), out);
    REQUIRE(ToHex(out, sizeof(out)) == "01b959136a52436c6ead838003a7ec95");
  }
}

TEST_CASE("XCrypt_DES_CBC", "[crypt]") {
  // Anchors the DES primitive to the published FIPS 46-3 vector, then pins
  // the XeCryptDesCbc chaining (key 133457799BBCDFF1, IV 0123456789ABCDEF).
  const uint8_t pt[16] = {0x01, 0x23, 0x45, 0x67, 0x89, 0xAB, 0xCD, 0xEF,
                          0x4E, 0x6F, 0x77, 0x20, 0x69, 0x73, 0x20, 0x74};
  const uint8_t expected_ct[16] = {0x94, 0x8A, 0x43, 0xF9, 0x8A, 0x83, 0x4F,
                                   0x7E, 0xD7, 0x6F, 0x8F, 0xA7, 0xC9, 0x12,
                                   0x3E, 0xF1};

  DES ecb_check(0x0123456789ABCDEFull);
  REQUIRE(ecb_check.encrypt(0x4E6F772069732074ull) == 0x3FA40E8A984D4815ull);

  DES key_sched(0x133457799BBCDFF1ull);
  uint64_t keytab[16];
  std::memcpy(keytab, key_sched.get_sub_key(), sizeof(keytab));

  uint8_t ct[16] = {};
  uint64_t feed = 0x0123456789ABCDEFull;
  DesCbc(keytab, pt, sizeof(pt), ct, &feed, true);
  REQUIRE(std::memcmp(ct, expected_ct, sizeof(ct)) == 0);
  REQUIRE(feed == LoadBe64(expected_ct + 8));

  uint8_t rt[16] = {};
  feed = 0x0123456789ABCDEFull;
  DesCbc(keytab, ct, sizeof(ct), rt, &feed, false);
  REQUIRE(std::memcmp(rt, pt, sizeof(rt)) == 0);
  REQUIRE(feed == LoadBe64(ct + 8));
}

TEST_CASE("XCrypt_RotSumSha", "[crypt]") {
  // Hand-computed rotating checksums through the XeCryptRotSumSha hashing.
  {
    const uint8_t inp_1[] = {'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'};
    const uint8_t inp_2[] = {'0', '1', '2', '3', '4', '5', '6', '7',
                             '8', '9', 'A', 'B', 'C', 'D', 'E', 'F'};
    uint64_t sum[4] = {};
    RotSum(inp_1, sizeof(inp_1), sum);
    RotSum(inp_2, sizeof(inp_2), sum);
    REQUIRE(sum[0] == 0x0ull);
    REQUIRE(sum[1] == 0xC74BF09537F89E22ull);
    REQUIRE(sum[2] == 0xFFFFFFFFFFFFFFFDull);
    REQUIRE(sum[3] == 0x89A8C7E72EADC968ull);

    uint8_t out[20];
    RotSumSha(inp_1, sizeof(inp_1), inp_2, sizeof(inp_2), out);
    REQUIRE(ToHex(out, sizeof(out)) ==
            "96ccc9a7974ddb386c18ddb92536bb45b6290751");
  }
  {
    uint8_t out[20];
    RotSumSha(nullptr, 0, nullptr, 0, out);
    REQUIRE(ToHex(out, sizeof(out)) ==
            "c1f48a59c2629f48b955483785512db79040b3c1");
  }
}

TEST_CASE("XCrypt_PKCS1_format_verify_roundtrip", "[crypt]") {
  // SHA-1("abc") formatted as a 128-byte type-0 block (independently
  // constructed reference), then format/verify round trips.
  const uint8_t hash[20] = {0xa9, 0x99, 0x3e, 0x36, 0x47, 0x06, 0x81, 0x6a,
                            0xba, 0x3e, 0x25, 0x71, 0x78, 0x50, 0xc2, 0x6c,
                            0x9c, 0xd0, 0xd8, 0x9d};
  const char* expected_hex =
      "9dd8d09c6cc2507871253eba6a810647363e99a9"
      "140400051a02030e2b05060930213000ffffffff"
      "ffffffffffffffffffffffffffffffffffffffff"
      "ffffffffffffffffffffffffffffffffffffffff"
      "ffffffffffffffffffffffffffffffffffffffff"
      "ffffffffffffffffffffffffffffffffffffffff"
      "ffffffffffff0100";
  std::string expected;
  for (size_t i = 0; expected_hex[i] && expected_hex[i + 1]; i += 2) {
    unsigned v;
    std::sscanf(expected_hex + i, "%2x", &v);
    expected += static_cast<char>(v);
  }
  REQUIRE(expected.size() == 128);

  uint8_t sig[128];
  Pkcs1Format(hash, 0, sig, sizeof(sig));
  REQUIRE(std::memcmp(sig, expected.data(), sizeof(sig)) == 0);

  for (uint32_t format = 0; format < 3; format++) {
    uint8_t block[128];
    Pkcs1Format(hash, format, block, sizeof(block));
    REQUIRE(Pkcs1DetectFormat(block) == format);
    uint8_t recheck[128];
    Pkcs1Format(hash, Pkcs1DetectFormat(block), recheck, sizeof(recheck));
    REQUIRE(std::memcmp(block, recheck, sizeof(block)) == 0);
  }

  // Out-of-range sizes only get the 0xFF fill, so verification fails.
  uint8_t small[38];
  Pkcs1Format(hash, 0, small, sizeof(small));
  REQUIRE(small[0] == 0xFF);
}

TEST_CASE("XCrypt_BnQwNeModInv_known_answers", "[crypt]") {
  // 2-adic inverses: (input * result) mod 2^64 == 1.
  const uint64_t inputs[] = {3, 0xFFFFFFFFFFFFFFFFull, 0x123456789ABCDEF1ull,
                             0x7310ABCD12345679ull, 7};
  const uint64_t expected[] = {0xAAAAAAAAAAAAAAABull, 0xFFFFFFFFFFFFFFFFull,
                               0x77B73D68B2CC5211ull, 0xE720BF1FF19E33C9ull,
                               0x6DB6DB6DB6DB6DB7ull};
  for (size_t i = 0; i < 5; i++) {
    const uint64_t inv = ModInv(inputs[i]);
    REQUIRE(inv == expected[i]);
    REQUIRE(inputs[i] * inv == 1ull);
  }
}

TEST_CASE("XCrypt_BnQwNeModMul_known_answers", "[crypt]") {
  // Montgomery multiplication out = a * b / 2^(64 * n) mod modulus.
  {
    const uint64_t a[1] = {0x1234567890ABCDEFull};
    const uint64_t b[1] = {0xFEDCBA0987654321ull};
    const uint64_t m[1] = {0xFFFFFFFFFFFFFFC5ull};
    uint64_t out[1] = {};
    ModMul(a, b, out, 0x34115B1E5F75270Dull, m, 1);
    REQUIRE(out[0] == 0xC7509CD1B8B06EABull);
  }
  {
    const uint64_t a[2] = {0x123456789ABCDEFull, 0x123456789ABCDEFull};
    const uint64_t b[2] = {0xFEDCBA987654321ull, 0xFEDCBA987654321ull};
    const uint64_t m[2] = {0xFFFFFFFFFFFFFF61ull, 0xFFFFFFFFFFFFFFFFull};
    uint64_t out[2] = {};
    ModMul(a, b, out, 0x4A1019C2D14EE4A1ull, m, 2);
    REQUIRE(out[1] == 0xC1B54CAC6EB681C6ull);
    REQUIRE(out[0] == 0x5C74FAC1E3B51D10ull);
  }
}

namespace {

// Guest XECRYPT_MD5_STATE layout after the layout fix: 32-bit count,
// state words A to D. FFmpeg keeps its words D to A, so loading reverses.
struct Md5GuestState {
  uint32_t count;
  uint32_t state[4];
  uint8_t buffer[64];
};

// Same layout crypt.cc assumes for AVMD5.
struct Md5Internal {
  uint64_t len;
  uint8_t block[64];
  uint32_t abcd[4];
};

void Md5GuestInit(Md5GuestState* s) {
  std::memset(s, 0, sizeof(*s));
  s->state[0] = 0x67452301;
  s->state[1] = 0xefcdab89;
  s->state[2] = 0x98badcfe;
  s->state[3] = 0x10325476;
}

void Md5GuestLoad(AVMD5* md5, const Md5GuestState* s) {
  Md5Internal* internal = reinterpret_cast<Md5Internal*>(md5);
  for (int i = 0; i < 4; i++) {
    internal->abcd[i] = s->state[3 - i];
  }
  std::memcpy(internal->block, s->buffer, sizeof(s->buffer));
  internal->len = s->count;
}

void Md5GuestStore(AVMD5* md5, Md5GuestState* s) {
  const Md5Internal* internal = reinterpret_cast<const Md5Internal*>(md5);
  for (int i = 0; i < 4; i++) {
    s->state[i] = internal->abcd[3 - i];
  }
  std::memcpy(s->buffer, internal->block, sizeof(s->buffer));
  s->count = static_cast<uint32_t>(internal->len);
}

}  // namespace

TEST_CASE("XCrypt_MD5_state_layout_chain", "[crypt]") {
  // Init/Update/Final through the fixed guest layout must give the standard
  // MD5("abc") across split updates. A straight (non-reversed) word load or
  // a 64-bit count would not.
  Md5GuestState guest;
  Md5GuestInit(&guest);

  AVMD5* md5 = av_md5_alloc();
  Md5GuestLoad(md5, &guest);
  av_md5_update(md5, reinterpret_cast<const uint8_t*>("a"), 1);
  Md5GuestStore(md5, &guest);
  REQUIRE(guest.count == 1);

  Md5GuestLoad(md5, &guest);
  av_md5_update(md5, reinterpret_cast<const uint8_t*>("bc"), 2);
  Md5GuestStore(md5, &guest);
  REQUIRE(guest.count == 3);

  Md5GuestLoad(md5, &guest);
  uint8_t digest[16];
  av_md5_final(md5, digest);
  av_free(md5);
  REQUIRE(ToHex(digest, sizeof(digest)) ==
          "900150983cd24fb0d6963f7d28e17f72");

  // The digest is left in the state words (little-endian words of it).
  REQUIRE(guest.state[0] == 0x67452301u);  // still pre-final store here
  uint32_t w0 = static_cast<uint32_t>(digest[0]) |
                (static_cast<uint32_t>(digest[1]) << 8) |
                (static_cast<uint32_t>(digest[2]) << 16) |
                (static_cast<uint32_t>(digest[3]) << 24);
  uint32_t w3 = static_cast<uint32_t>(digest[12]) |
                (static_cast<uint32_t>(digest[13]) << 8) |
                (static_cast<uint32_t>(digest[14]) << 16) |
                (static_cast<uint32_t>(digest[15]) << 24);
  REQUIRE(w0 == 0x98500190u);
  REQUIRE(w3 == 0x727fe128u);
}

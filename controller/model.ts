/**
 * Pure Controller Lab logic: labels, badges and keyboard tokens.
 *
 * Kept out of the TSX so the behaviour can be tested without a browser.
 */

export const OUTPUT_ORDER: readonly string[] = [
  "a",
  "b",
  "x",
  "y",
  "leftshoulder",
  "rightshoulder",
  "lefttrigger",
  "righttrigger",
  "back",
  "start",
  "guide",
  "leftstick",
  "rightstick",
  "dpup",
  "dpdown",
  "dpleft",
  "dpright"
];

export const BADGES: Record<string, string> = {
  a: "A",
  b: "B",
  x: "X",
  y: "Y",
  leftshoulder: "LB",
  rightshoulder: "RB",
  lefttrigger: "LT",
  righttrigger: "RT",
  back: "◀",
  start: "▶",
  guide: "G",
  leftstick: "LS",
  rightstick: "RS",
  dpup: "▲",
  dpdown: "▼",
  dpleft: "◀",
  dpright: "▶"
};

export function shortLabel(label: string) {
  return label
    .replace(/\s*\([^)]*\)\s*$/, "")
    .replace(/\s+click$/i, "")
    .trim();
}

export function formatBinding(binding: string) {
  return binding ? binding.split(/\s+/).map((token) => token.toUpperCase()).join(" ") : "—";
}

const KEY_NAMES: Record<number, string> = {
  0x08: "Backspace",
  0x09: "Tab",
  0x0d: "Enter",
  0x1b: "Esc",
  0x20: "Space",
  0x21: "PgUp",
  0x22: "PgDn",
  0x23: "End",
  0x24: "Home",
  0x25: "←",
  0x26: "↑",
  0x27: "→",
  0x28: "↓",
  0x2d: "Ins",
  0x2e: "Del",
  0x6a: "*",
  0x6b: "+",
  0x6d: "-",
  0x6e: ".",
  0x6f: "/",
  0xa0: "LShift",
  0xa1: "RShift",
  0xa2: "LCtrl",
  0xa3: "RCtrl",
  0xa4: "LAlt",
  0xa5: "RAlt",
  0xba: ";",
  0xbb: "=",
  0xbc: ",",
  0xbd: "-",
  0xbe: ".",
  0xbf: "/",
  0xc0: "`",
  0xdb: "[",
  0xdc: "\\",
  0xdd: "]",
  0xde: "'"
};

export function vkName(vk: number) {
  if (vk >= 0x30 && vk <= 0x39) return String.fromCharCode(vk);
  if (vk >= 0x41 && vk <= 0x5a) return String.fromCharCode(vk);
  if (vk >= 0x60 && vk <= 0x69) return `Num${vk - 0x60}`;
  if (vk >= 0x70 && vk <= 0x87) return `F${vk - 0x6f}`;
  return KEY_NAMES[vk] ?? `0x${vk.toString(16).toUpperCase()}`;
}

export function formatKey(token: string) {
  let key = token;
  if (key.startsWith("^") || key.startsWith("_")) {
    key = key.slice(1);
  }
  if (/^0x/i.test(key)) {
    const vk = Number.parseInt(key, 16);
    if (Number.isFinite(vk)) return vkName(vk);
  }
  return key.length === 1 ? key.toUpperCase() : key;
}

export function formatKeys(binding: string) {
  const keys = binding.split(/\s+/).filter(Boolean).map(formatKey);
  return keys.length ? keys.join(" / ") : "—";
}

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { createReadStream, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

// The XenNative product layers live outside the dashboard folder. Keep one alias
// table for Vite and tsconfig.json so imports read the same in both.
const project = fileURLToPath(new URL("../../../../", import.meta.url));
const local = (path) => fileURLToPath(new URL(path, import.meta.url));

// Optional local artwork for the mock games: <slug>.webp/png/jpg files in
// scratch/mock-games/ (gitignored). When the folder is absent the mock keeps
// its built-in placeholder icons.
const mockArtDir = fileURLToPath(new URL("../../../../scratch/mock-games", import.meta.url));
const MOCK_ART_TYPES = {
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg"
};

function mockArtFiles() {
  try {
    return Object.fromEntries(
      readdirSync(mockArtDir)
        .filter((name) => name.slice(name.lastIndexOf(".")).toLowerCase() in MOCK_ART_TYPES)
        .map((name) => [
          name.slice(0, name.lastIndexOf(".")),
          `/mock-art/${encodeURIComponent(name)}`
        ])
    );
  } catch {
    return {};
  }
}

function mockArtPlugin() {
  return {
    name: "xennative-mock-art",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? "").split("?")[0];
        if (!path.startsWith("/mock-art/")) return next();
        const name = decodeURIComponent(path.slice("/mock-art/".length));
        const dot = name.lastIndexOf(".");
        const slug = name.slice(0, dot);
        const ext = name.slice(dot).toLowerCase();
        if (dot <= 0 || !/^[a-z0-9-]+$/i.test(slug) || !(ext in MOCK_ART_TYPES)) {
          return next();
        }
        const file = join(mockArtDir, name);
        if (!existsSync(file)) return next();
        res.setHeader("Content-Type", MOCK_ART_TYPES[ext]);
        res.setHeader("Cache-Control", "no-store");
        createReadStream(file).pipe(res);
      });
    }
  };
}

// The app serves dist/ from its own URL scheme (blades_overlay_mac.mm), so
// absolute paths like /fonts/... resolve against the bundle's blades/ folder.
export default defineConfig(({ command }) => ({
  define: {
    __XENNATIVE_MOCK_ART__: JSON.stringify(command === "serve" ? mockArtFiles() : {})
  },
  plugins: [react(), tailwindcss(), mockArtPlugin()],
  resolve: {
    alias: [
      { find: "@app", replacement: local("./src") },
      { find: "@bridge", replacement: local("../../../../bridge") },
      { find: "@controller", replacement: local("../../../../controller") },
      { find: "@design", replacement: local("../../../../design") },
      { find: "@ui-1x", replacement: local("../../../../UI-1x") },
      // Files outside the dashboard folder resolve bare packages from the
      // dashboard's own node_modules.
      { find: "react", replacement: local("./node_modules/react") },
      { find: "react-dom", replacement: local("./node_modules/react-dom") },
      // Zustand's package entry is CJS; use its ESM build so `create` is a
      // named export in the dev server and the production bundle.
      { find: /^zustand$/, replacement: local("./node_modules/zustand/esm/index.mjs") },
      { find: "three", replacement: local("./node_modules/three") }
    ]
  },
  server: {
    // Fixed, unassigned high port outside OS ephemeral ranges and the test
    // harness range (5300-5699). Fail instead of silently moving if occupied.
    port: 27483,
    strictPort: true,
    // The dev server and the browser tests read UI-1x/ and controller/
    // through the aliases above.
    fs: { allow: [project] }
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    assetsInlineLimit: 0,
    // WebKit on the oldest supported macOS (15.0, Safari 18).
    target: "safari18"
  }
}));

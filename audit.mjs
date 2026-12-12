import { readFileSync, readdirSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";

const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
  .split("\0")
  .filter(Boolean);

const documentation = new Set([
  "AGENTS.md",
  "CHANGELOG.md",
  "README.md",
  "docs/ASSETS_3D.md",
  "docs/DEVELOPMENT.md",
  "docs/GAMEPLAY.md",
  "docs/QA.md",
  "docs/TRACKER.md",
]);

const allowed =
  /^(?:\.gitignore|\.github\/workflows\/pages\.yml|(?:src\/[\w-]+|vite\.config)\.ts|src\/style\.css|index\.html|package(?:-lock)?\.json|tsconfig\.json|audit\.mjs|sim3d\.test\.ts|browser3d\.spec\.ts|public\/models\/[\w-]+\.glb)$/;

for (const path of files) {
  if (path !== "resume.mjs" && !allowed.test(path) && !documentation.has(path)) {
    throw Error("Review tracked file " + path);
  }
  if (!path.endsWith(".glb")) {
    const buf = readFileSync(path);
    if (buf.includes(0) || /[A-Za-z0-9+/]{512}/.test(buf.toString("utf8"))) {
      throw Error("Review binary or embedded blob in " + path);
    }
  }
}

let bytes = 0;
for (const path of readdirSync("dist", { recursive: true })) {
  const file = "dist/" + path;
  if (statSync(file).isDirectory()) continue;
  bytes += statSync(file).size;
  if (
    !/^(index\.html|models\/[\w-]+\.glb|assets\/(index-[\w-]+\.(js|css)|(?:be-vietnam-pro|bungee)-[\w-]+\.woff2?))$/.test(
      path,
    )
  ) {
    throw Error("Unexpected built asset " + file);
  }
  if (!path.includes(".woff") && !path.endsWith(".glb")) {
    const code = readFileSync(file, "utf8");
    if (
      /\/costume|group\.png|\.ktv-local|data:image\/(?:jpeg|webp|jpg|png);base64,[\w+/=]{256}/i.test(
        code,
      )
    ) {
      throw Error("Review private assets in " + file);
    }
  }
}

if (bytes > 25_000_000) throw Error("Over 25 MB size limit: " + bytes);
console.log(
  "Public 3D release checked:",
  files.length,
  "tracked files,",
  bytes,
  "bytes built",
);

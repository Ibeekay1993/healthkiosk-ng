import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const root = resolve(process.cwd());
const publicDir = resolve(root, "public");
const metaPath = resolve(publicDir, "build-meta.json");

mkdirSync(dirname(metaPath), { recursive: true });

function computeOpaqueBuildToken(dir) {
  const hash = createHash("sha256");
  const walk = (current) => {
    const entries = readdirSync(current).sort();
    for (const entry of entries) {
      if (["node_modules", "dist", "android", ".firebase", ".cloudflare"].includes(entry)) continue;
      const fullPath = join(current, entry);
      const st = statSync(fullPath);
      if (st.isDirectory()) {
        walk(fullPath);
      } else if (/\.(ts|tsx|css|html|json)$/.test(entry) && entry !== "build-meta.json") {
        hash.update(fullPath.replace(root, ""));
        hash.update(readFileSync(fullPath));
      }
    }
  };
  walk(dir);
  return hash.digest("hex").slice(0, 12);
}

const token = computeOpaqueBuildToken(resolve(root, "src"));
const version = process.env.npm_package_version || "1.1.0";
const payload = {
  buildId: `${version}_${token}`,
  version,
};

writeFileSync(metaPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");

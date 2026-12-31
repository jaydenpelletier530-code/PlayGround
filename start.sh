#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$SCRIPT_DIR"
cd "$PROJECT_DIR"

PORT="${PORT:-3000}"
export PORT
DIST_DIR="$PROJECT_DIR/dist"

timed() { /usr/bin/time -p "$@"; }

# 1. Install dependencies when node_modules is missing or package files changed.
if [[ -f package.json ]]; then
  deps_hash="$(sha256sum package.json 2>/dev/null || true)"
  if [[ -f package-lock.json ]]; then
    deps_hash="${deps_hash}$(sha256sum package-lock.json)"
  fi
  deps_hash="$(printf '%s' "$deps_hash" | sha256sum | cut -d' ' -f1)"
  stamp="$PROJECT_DIR/node_modules/.omgithub-deps-hash"
  current_hash="$(cat "$stamp" 2>/dev/null || true)"
  if [[ ! -d node_modules ]] || [[ "$current_hash" != "$deps_hash" ]]; then
    if [[ -f package-lock.json ]]; then
      timed npm ci --no-audit --no-fund
    else
      timed npm install --no-audit --no-fund
    fi
    timed mkdir -p node_modules
    printf '%s\n' "$deps_hash" > "$stamp"
  fi
fi

# 2. Build the production static output inside the project directory.
timed node "$PROJECT_DIR/node_modules/vite/bin/vite.js" build --base ./

# 3. Write worker metadata (outside source; metadata only).
if [[ -n "${OPENCODE_WEB_DIR:-}" ]]; then
  timed mkdir -p "$OPENCODE_WEB_DIR"
  timed node -e 'const fs = require("fs"); fs.writeFileSync(process.argv[1], JSON.stringify({ project: process.argv[2], directory: process.argv[3] }) + "\n");' \
    "$OPENCODE_WEB_DIR/deployment-output.json" "$PROJECT_DIR" "$DIST_DIR"
fi

# 4. Serve the built static directory in the foreground on PORT.
exec /usr/bin/time -p node -e '
const http = require("http");
const fs = require("fs");
const path = require("path");
const root = path.resolve(process.argv[1]);
const port = Number(process.argv[2] || 3000);
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".wasm": "application/wasm",
  ".glb": "model/gltf-binary",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".map": "application/json"
};
const server = http.createServer((req, res) => {
  try {
    const url = new URL(req.url || "/", "http://localhost");
    const decoded = decodeURIComponent(url.pathname);
    let file = path.resolve(root, "." + decoded);
    if (file !== root && !file.startsWith(root + path.sep)) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Not found");
      return;
    }
    let stat;
    try { stat = fs.statSync(file); } catch {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Not found");
      return;
    }
    if (stat.isDirectory()) {
      file = path.join(file, "index.html");
      try { stat = fs.statSync(file); } catch {
        res.writeHead(404, { "Content-Type": "text/plain" });
        res.end("Not found");
        return;
      }
    }
    res.writeHead(200, {
      "Content-Type": mime[path.extname(file).toLowerCase()] || "application/octet-stream",
      "Content-Length": stat.size,
      "Cache-Control": "no-cache"
    });
    if (req.method === "HEAD") { res.end(); return; }
    fs.createReadStream(file).on("error", () => res.destroy()).pipe(res);
  } catch (error) {
    res.writeHead(500, { "Content-Type": "text/plain" });
    res.end("Server error");
  }
});
server.on("error", (error) => { console.error(error); process.exit(1); });
server.listen(port, "0.0.0.0", () => console.log(`Serving ${root} on http://0.0.0.0:${port}`));
' "$DIST_DIR" "$PORT"

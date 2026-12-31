#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"
cd "$PROJECT_DIR"
: "${OPENCODE_WEB_DIR:?OPENCODE_WEB_DIR must point to the worker metadata directory.}"
PORT="${PORT:-3000}"
export PORT

if [[ ! "$PORT" =~ ^[0-9]+$ ]] || (( PORT < 1 || PORT > 65535 )); then
  echo "PORT must be an integer between 1 and 65535 (got: $PORT)." >&2
  exit 1
fi

if [[ -f package.json ]]; then
  if [[ -f package-lock.json ]]; then
    /usr/bin/time -p npm ci --no-audit --no-fund
  else
    /usr/bin/time -p npm install --no-audit --no-fund
  fi
  if /usr/bin/time -p node -e 'const p=require("./package.json"); process.exit(p.scripts?.build ? 0 : 1)'; then
    /usr/bin/time -p npm run build
  fi
fi

if [[ -f "$PROJECT_DIR/dist/index.html" ]]; then
  STATIC_DIR="$PROJECT_DIR/dist"
elif [[ -f "$PROJECT_DIR/build/index.html" ]]; then
  STATIC_DIR="$PROJECT_DIR/build"
elif [[ -f "$PROJECT_DIR/out/index.html" ]]; then
  STATIC_DIR="$PROJECT_DIR/out"
elif [[ -f "$PROJECT_DIR/index.html" ]]; then
  STATIC_DIR="$PROJECT_DIR"
else
  echo "No static app found. Expected index.html in dist/, build/, out/, or the project root." >&2
  exit 1
fi
STATIC_DIR="$(cd "$STATIC_DIR" && pwd -P)"
case "$STATIC_DIR/" in
  "$PROJECT_DIR/"*) ;;
  *) echo "Static output must stay inside $PROJECT_DIR (got $STATIC_DIR)." >&2; exit 1 ;;
esac

if [[ -n "${OPENCODE_WEB_DIR:-}" ]]; then
  export PROJECT_DIR
  /usr/bin/time -p mkdir -p "$OPENCODE_WEB_DIR"
  /usr/bin/time -p node -e 'const fs=require("node:fs"); const p=process.argv[1]; const d=process.argv[2]; fs.writeFileSync(p, JSON.stringify({project:process.env.PROJECT_DIR,directory:d})+"\n")' \
    "$OPENCODE_WEB_DIR/deployment-output.json" "$STATIC_DIR"
fi

export STATIC_DIR
/usr/bin/time -p node --input-type=module <<'NODE'
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, resolve, sep } from 'node:path'

const root = resolve(process.env.STATIC_DIR)
const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
}
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    let file = resolve(root, `.${pathname}`)
    if (file !== root && !file.startsWith(root + sep)) {
      res.writeHead(403).end('Forbidden')
      return
    }
    try {
      if ((await stat(file)).isDirectory()) file = join(file, 'index.html')
      await stat(file)
    } catch {
      // Single-page apps may use client-side routes.
      file = join(root, 'index.html')
    }
    const data = await readFile(file)
    res.writeHead(200, {
      'Content-Type': mime[extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    })
    res.end(data)
  } catch (error) {
    console.error(error)
    if (!res.headersSent) res.writeHead(500)
    res.end('Internal server error')
  }
})
server.listen(Number(process.env.PORT), '0.0.0.0', () => {
  console.log(`Serving ${root} on http://0.0.0.0:${process.env.PORT}`)
})
NODE

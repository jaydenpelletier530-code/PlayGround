#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
cd "$PROJECT_DIR"
PORT="${PORT:-3000}"
[[ "$PORT" =~ ^[0-9]+$ ]] || { echo "PORT must be numeric: $PORT" >&2; exit 1; }

# This is a dependency-free static project. Building means copying its source entry point into dist.
BUILD_DIR="$PROJECT_DIR/dist"
/usr/bin/time -p mkdir -p "$BUILD_DIR"
/usr/bin/time -p cp "$PROJECT_DIR/public/index.html" "$BUILD_DIR/index.html"

# Publish the static output path for the preview controller.
/usr/bin/time -p node -e '
const fs = require("node:fs");
const path = require("node:path");
const [project, directory, output] = process.argv.slice(1);
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, JSON.stringify({ project, directory }));
' "$PROJECT_DIR" "$BUILD_DIR" "/home/runner/work/_temp/omgithub-web/deployment-output.json"

# Keep the server in the foreground so the controller can monitor its lifecycle.
exec /usr/bin/time -p python3 -m http.server "$PORT" --bind 0.0.0.0 --directory "$BUILD_DIR"

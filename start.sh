#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OUTPUT_DIR="$PROJECT_DIR/dist"
PORT="${PORT:-3000}"

run_timed() {
  /usr/bin/time -p "$@"
}

cd "$PROJECT_DIR"
if [[ -f package.json ]]; then
  run_timed npm install --no-audit --no-fund
  if run_timed node -e "const p=require('./package.json'); process.exit(p.scripts?.build ? 0 : 1)"; then
    run_timed npm run build
  elif [[ ! -f index.html ]]; then
    echo 'package.json has no build script and no root index.html.' >&2
    exit 1
  fi
fi

if [[ ! -f "$OUTPUT_DIR/index.html" || ( -f index.html && index.html -nt "$OUTPUT_DIR/index.html" ) ]]; then
  run_timed rm -rf "$OUTPUT_DIR"
  run_timed mkdir -p "$OUTPUT_DIR"
  if [[ -f index.html ]]; then
    run_timed cp index.html "$OUTPUT_DIR/index.html"
  fi
  if [[ -d assets ]]; then
    run_timed cp -a assets "$OUTPUT_DIR/assets"
  fi
fi

if [[ ! -f "$OUTPUT_DIR/index.html" ]]; then
  echo "Built static directory is missing index.html: $OUTPUT_DIR" >&2
  exit 1
fi

run_timed mkdir -p /home/runner/work/_temp/omgithub-web
run_timed node -e 'const fs=require("node:fs"); const p=process.argv[1]; const d=process.argv[2]; fs.writeFileSync("/home/runner/work/_temp/omgithub-web/deployment-output.json", JSON.stringify({project:p,directory:d})+"\n")' "$PROJECT_DIR" "$OUTPUT_DIR"
echo "Serving $OUTPUT_DIR on 0.0.0.0:$PORT"
run_timed python3 -m http.server "$PORT" --bind 0.0.0.0 --directory "$OUTPUT_DIR"

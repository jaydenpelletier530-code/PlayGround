#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
: "${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR outside the source tree}"

run_timed() {
  /usr/bin/time -p "$@"
}

run_timed mkdir -p "$CAPTURE_DIR"
cd "$PROJECT_DIR"
export CAPTURE_READY_SELECTOR="${CAPTURE_READY_SELECTOR:-#menu}"
export CAPTURE_STRICT="${CAPTURE_STRICT:-1}"
run_timed node "${RUNTIME_DIR:?}/scripts/default-capture.mjs"

#!/usr/bin/env bash

# Nightcode CLI launcher
# Requires Bun and a running Nightcode API server.
# Preserves the caller's working directory.
# Supports Linux, macOS and Git Bash on Windows.

set -e

# Resolve the script directory, including symbolic links.
SOURCE="${BASH_SOURCE[0]}"

while [ -h "$SOURCE" ]; do
  DIR="$(cd -P "$(dirname "$SOURCE")" >/dev/null 2>&1 && pwd)"
  SOURCE="$(readlink "$SOURCE")"
  [[ $SOURCE != /* ]] && SOURCE="$DIR/$SOURCE"
done

SCRIPT_DIR="$(cd -P "$(dirname "$SOURCE")" >/dev/null 2>&1 && pwd)"

CLI_ABS_PATH="$SCRIPT_DIR/packages/cli/src/index.tsx"
ENV_FILE="$SCRIPT_DIR/.env"

# Check requirements.
if ! command -v bun >/dev/null 2>&1; then
  echo "Error: Bun is not installed or available in PATH." >&2
  exit 1
fi

if [ ! -f "$CLI_ABS_PATH" ] || [ ! -f "$ENV_FILE" ]; then
  echo "Error: Nightcode CLI entry point or .env file missing." >&2
  exit 1
fi

# Launch Nightcode without changing the working directory.
exec bun --env-file="$ENV_FILE" "$CLI_ABS_PATH" "$@"
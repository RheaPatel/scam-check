#!/bin/sh
# macOS: double-click. Linux: ./setup.command
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  echo "Please install Node.js 22 or newer from https://nodejs.org, then run this again."
else
  npm install && npm run setup
fi
printf '\nPress Enter to close.'
read -r _

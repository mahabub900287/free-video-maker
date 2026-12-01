#!/data/data/com.termux/files/usr/bin/bash
#
# Termux setup for free-video-maker (Android).
# Run inside Termux (from F-Droid, NOT Play Store):
#   curl -sSL https://raw.githubusercontent.com/<you>/free-video-maker/main/scripts/android-setup.sh | bash
#
set -euo pipefail

echo ">> Updating packages"
pkg update -y
pkg upgrade -y

echo ">> Installing base tools"
pkg install -y \
  python nodejs ffmpeg git gh openssh jq curl wget \
  cloudflared libffi openssl rust binutils

echo ">> Granting storage access"
termux-setup-storage || true

echo ">> Keeping the device awake during long jobs"
termux-wake-lock || true

echo ">> Python deps for local testing (small subset — most work happens in GitHub Actions)"
pip install --upgrade pip
pip install edge-tts requests jsonschema Pillow

echo ">> GitHub login (interactive)"
if ! gh auth status >/dev/null 2>&1; then
  gh auth login --web --git-protocol https
fi

echo
echo "Setup done."
echo
echo "Next:"
echo "  1. Clone your fork:          gh repo clone <you>/free-video-maker"
echo "  2. Dispatch a render:        gh workflow run render.yml -R <you>/free-video-maker -f manifest=\"\$(cat manifest.json)\""
echo "  3. Watch progress:           gh run watch -R <you>/free-video-maker"
echo "  4. Download the final MP4:   gh release download render-<slug>-<run_id> -R <you>/free-video-maker"
echo
echo "The MCP router is deployed separately to Cloudflare Workers (see mcp-router/README-worker.md)."

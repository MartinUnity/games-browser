#!/usr/bin/env bash
# sync-to-pv.sh — Sync games repo to the local PV mount point.
#
# Usage:
#   ./sync-to-pv.sh            # dry-run (default, shows what would be copied)
#   ./sync-to-pv.sh --apply    # actually sync
#
# Prerequisites:
#   - Run from the repo root (where index.html and game*/ folders live)
#   - The PV path must be writable by the current user

set -euo pipefail

PV_PATH="/mnt/data/k8s/games-browser"

# Use an array so exclude patterns with quotes survive word-splitting
DRY_RUN_RSYNC=(rsync -av --delete --dry-run \
  --exclude='.git' \
  --exclude='_deploy' \
  --exclude='*.swp' \
  --exclude='.opencode' \
  --exclude='*.md' \ 
  --exclude='*.sh')

# Determine mode
APPLY=false
for arg in "$@"; do
  if [[ "$arg" == "--apply" ]]; then
    APPLY=true
  fi
done

# Verify PV path exists
if [[ ! -d "$PV_PATH" ]]; then
  echo "ERROR: PV mount point does not exist: $PV_PATH"
  echo "  Make sure the PV is provisioned and the directory exists on this node."
  exit 1
fi

# Verify source files exist
if [[ ! -f "index.html" ]]; then
  echo "ERROR: index.html not found in $(pwd)"
  echo "  Run this script from the repo root."
  exit 1
fi

echo "=================================================="
echo "  Games Browser — Sync to PV"
echo "=================================================="
echo "  Source:      $(pwd)"
echo "  Destination: $PV_PATH"
echo "  Mode:        $(if $APPLY; then echo 'APPLY (actual sync)'; else echo 'DRY-RUN (no changes)'; fi)"
echo "=================================================="
echo ""

if $APPLY; then
  APPLY_RSYNC=(rsync -av --delete \
    --exclude='.git' \
    --exclude='_deploy' \
    --exclude='*.swp' \
    --exclude='.opencode' \
    --exclude='*.md' \
    --exclude='*.sh')
  echo "Running actual sync..."
  echo ""
  "${APPLY_RSYNC[@]}" . "$PV_PATH/"
else
  echo "Running dry-run — no files will be modified:"
  echo ""
  "${DRY_RUN_RSYNC[@]}" . "$PV_PATH/"
fi

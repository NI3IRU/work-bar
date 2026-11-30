#!/usr/bin/env bash
# Runs the mod's tests: copies the mod and its tests into a temporary folder,
# since `claude plugin test` looks for tests inside the mod's own folder.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cp -R "$root/plugin/." "$tmp/"
cp -R "$root/tests" "$tmp/tests"
claude plugin test "$tmp"

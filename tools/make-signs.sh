#!/bin/sh
# Make the QR codes for the wall signs (prototype/signs.html).
# Usage: tools/make-signs.sh https://your-site.example/path/
# The address must end in "/". Each code opens  <address>#at=<place>.
# For a test on your own Wi-Fi use e.g. http://192.168.1.20:8080/
set -eu
base="${1:?Usage: tools/make-signs.sh https://your-site.example/path/}"
case "$base" in */) ;; *) echo "The address must end in /" >&2; exit 1 ;; esac
command -v qrencode >/dev/null || { echo "Install qrencode first (for example: sudo pacman -S qrencode / sudo apt install qrencode)" >&2; exit 1; }
out="$(dirname "$0")/../prototype/signs"
mkdir -p "$out"
for id in lobby reg waitb elev1 elev2 test pay pharm r205; do
  qrencode -t SVG -l M -m 2 -s 8 -o "$out/$id.svg" "${base}#at=${id}"
done
echo "Wrote $(ls "$out" | wc -l) QR codes to $out"

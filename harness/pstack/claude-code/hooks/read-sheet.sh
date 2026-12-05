#!/bin/sh
# Decode a pstack model sheet safely under LC_ALL=C.
# Handles UTF-16LE (PowerShell 5.1), UTF-8 BOM, CRLF, and stray NUL bytes.
set -eu

export LC_ALL=C
sheet=$1
[ -f "$sheet" ] && [ -r "$sheet" ] || exit 1

utf16=false
if [ "$(od -An -tx1 -N2 "$sheet" | tr -d ' \n')" = fffe ]; then
  iconv -f UTF-16LE -t UTF-8 "$sheet" >/dev/null 2>&1 || exit 1
  utf16=true
fi

bom=$(printf '\357\273\277')
stx=$(printf '\002')

if $utf16; then iconv -f UTF-16LE -t UTF-8 "$sheet"; else cat "$sheet"; fi |
  tr '\000\002\015' '\001\001\002' | sed -e "1s/^$bom//" -e "s/$stx\$//" | tr '\002' '\001'

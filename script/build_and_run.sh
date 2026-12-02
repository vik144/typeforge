#!/bin/zsh
# Build the standalone editor (outputs/Typeforge.html) and open it in the
# default browser. Pass --build to build without opening.
set -eu
cd "${0:A:h:h}"
python3 work/build.py
if [[ "${1:-}" != "--build" ]]; then
  open outputs/Typeforge.html
fi

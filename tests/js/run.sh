#!/bin/sh
# Runs the jsdom harnesses of the block editor in node:22-bookworm (there is no Node on the host).
#
#   tests/js/run.sh                 # ui, nodes, paste, animate and form, one after the other
#   tests/js/run.sh paste           # one of them
#   tests/js/run.sh paste --write   # regenerate tests/fixtures/paste/expected-pm/ instead of comparing
#
# jsdom lives in the Docker volume local_ivblocks_jsdom, mounted over tests/js/node_modules, so the plugin tree
# holds no node_modules of its own; `docker volume rm local_ivblocks_jsdom` after a change to package-lock.json.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../.." && pwd)
write=
names=
for arg in "$@"; do
    case "$arg" in
        --write) write=--write ;;
        ui | nodes | paste | animate | form) names="$names $arg" ;;
        *) echo "Unknown argument: $arg (ui, nodes, paste, animate, form, --write)" >&2; exit 2 ;;
    esac
done
[ -n "$names" ] || names="ui nodes paste animate form"
exec docker run --rm -v "$root:/p" -v local_ivblocks_jsdom:/p/tests/js/node_modules -w /p/tests/js \
    -e NPM_CONFIG_UPDATE_NOTIFIER=false node:22-bookworm sh -c '
        [ -f node_modules/.package-lock.json ] && cmp -s package-lock.json node_modules/.lock-copy \
            || { npm ci --no-audit --no-fund --loglevel=error && cp package-lock.json node_modules/.lock-copy; }
        status=0
        for name in $0; do
            echo "== $name"
            node "$name.mjs" $1 || status=1
        done
        exit $status' "$names" "$write"

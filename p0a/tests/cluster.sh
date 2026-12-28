#!/usr/bin/env bash
# Private CI runner only. Never connect to an existing database.
set -euo pipefail
unset PGHOSTADDR PGSERVICE PGSERVICEFILE PGOPTIONS PGPORT PGPASSWORD PGUSER PGDATABASE PGHOST
export PGHOST=127.0.0.1 PGDATABASE=postgres PGUSER="$(id -un)" LABEL_PNG=dist/proof/unused.png
PGPORT=$(python -c 'import socket;s=socket.socket();s.bind(("127.0.0.1",0));print(s.getsockname()[1])')
export PGPORT
dir=$(mktemp -d)
export P0_EMPTY_CLUSTER="$dir"
initdb -D "$dir" -A trust -E UTF8 --no-locale >/dev/null
echo "unix_socket_directories=''" >> "$dir/postgresql.conf"
pg_ctl -D "$dir" -l "$dir/log" -o "-p $PGPORT -h 127.0.0.1" start
trap 'pg_ctl -D "$dir" stop && rm -rf "$dir"' EXIT
module=$1
shift
python -B -u -m "p0a.tests.$module" "$@"

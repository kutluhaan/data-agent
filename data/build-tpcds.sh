#!/bin/bash
set -uo pipefail
CF="-D_FILE_OFFSET_BITS=64 -D_LARGEFILE_SOURCE -DYYDEBUG -DLINUX -g -w -fcommon"
echo "[1/4] deps"
apt-get update -qq && apt-get install -y -qq git gcc make flex bison >/dev/null 2>&1
echo "[2/4] clone"
rm -rf /src; git clone --depth 1 https://github.com/gregrahn/tpcds-kit.git /src >/dev/null 2>&1
cd /src/tools
echo "[3/4] compile (clean + -fcommon)"
make OS=LINUX clean >/dev/null 2>&1
make OS=LINUX CFLAGS="$CF" -j4 >/tmp/make.log 2>&1
if [ ! -x ./dsdgen ]; then
  echo "### MAKE FAILED — last 25 lines ###"; tail -25 /tmp/make.log; exit 2
fi
echo "[4/4] dsdgen built -> generating scale factor 1"
mkdir -p /out/tpcds
./dsdgen -scale 1 -dir /out/tpcds -terminate n -force 2>&1 | tail -3
for f in tpcds.sql tpcds_ri.sql; do [ -f "$f" ] && cp "$f" /out/ && echo "copied $f"; done
chmod -R a+rw /out
echo "DONE"; echo "files: $(ls /out/tpcds | wc -l)"; du -sh /out/tpcds

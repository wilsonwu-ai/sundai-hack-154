#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
mkdir -p build
sqlite=${SQLITE:-sqlite3}
cc -std=c11 -Wall -Wextra -Werror -shared -fPIC prototypes/sqlite/ledger.c \
    $(pkg-config --cflags sqlite3) $(pkg-config --cflags --libs libcrypto) -o build/ledger.so
run() {
  "$sqlite" -bail :memory: ".load ./build/ledger.so sqlite3_ledger_init" \
    "INSERT INTO ledger(body) VALUES ('Open'),('Save'),('Close');" "$1"
}
expected=$(node --input-type=module -e '
import { digest } from "./docs/lab/crypto.js";
let prev="0".repeat(64);
for(const item of ["Open","Save","Close"])prev=await digest(prev+item);
console.log(prev);')
test "$(run 'SELECT hash FROM ledger WHERE seq=3;')" = "$expected"
test "$(run 'SELECT count(*) FROM ledger_errors;')" = 0
for sql in "DELETE FROM ledger_entries" "UPDATE ledger_entries SET body='edited'" \
  "REPLACE INTO ledger_entries VALUES(1,'bad','bad')" \
  "INSERT INTO ledger_entries VALUES(4,'bad','bad')"; do
  if run "$sql" >/dev/null 2>&1; then echo "Unexpected success: $sql"; exit 1; fi
done
test "$(run "DROP TRIGGER ledger_fixed; UPDATE ledger_entries SET body='edited' WHERE seq=2; SELECT seq FROM ledger_errors;")" = 2
echo "SQLite append, independent digest, guards and tamper detection passed"

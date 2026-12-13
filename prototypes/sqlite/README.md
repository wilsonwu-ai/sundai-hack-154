# SQLite Ledger

Load this extension into a **fresh test database** to add a dedicated append-only log. It creates the `ledger` view, its backing table `ledger_entries`, the `ledger_errors` view, the `ledger_hash` function and four triggers. Other tables are unaffected. Load the same extension on each connection that writes or verifies the log.

## Build and test

Use a C compiler, pkg-config, the OpenSSL libcrypto headers and SQLite 3.37+ with loadable extension support. From the repository root run `npm run test:sqlite`. It compiles `build/ledger.so` and tests in memory. On macOS, if the system SQLite omits extension loading, use the Homebrew SQLite headers and shell.

```sh
export PKG_CONFIG_PATH="$(brew --prefix sqlite)/lib/pkgconfig:$(brew --prefix openssl)/lib/pkgconfig"
export SQLITE="$(brew --prefix sqlite)/bin/sqlite3"
npm run test:sqlite
"$SQLITE" :memory:
```

From a SQLite shell at the repository root run the following.

```sql
.load ./build/ledger.so sqlite3_ledger_init
INSERT INTO ledger(body) VALUES ('Open'), ('Save'), ('Close');
SELECT * FROM ledger;
SELECT * FROM ledger_errors;
SELECT seq, hash FROM ledger ORDER BY seq DESC LIMIT 1;
```

The error view should be empty. Store the final sequence number and hash in an independent trusted location. Compare both to that checkpoint on later verification. The [SQLite documentation](https://www.sqlite.org/loadext.html) describes the extension interface.

Each stamp is SHA-256 over the previous lowercase hex digest followed by the UTF-8 entry text. The first previous digest is 64 zero characters. The browser demo implements the same rule in JavaScript. The test compares the two implementations, exercises edit, delete and replace guards, and verifies detection of a damaged entry.

**Limit.** The guards protect ordinary writes to this log. Anyone who can alter the schema or the database file could remove triggers and reconstruct all subsequent hashes. A truncated chain can be internally consistent. Protect the schema, files and external checkpoint separately. No signatures, authorization, server replication or permanent storage are supplied by the browser demo.

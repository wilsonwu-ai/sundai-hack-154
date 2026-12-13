/* An opt-in, append-only log for one SQLite database. Load this extension on
 * each writer connection. Save (seq, hash) outside the DB to detect rollback.
 * The application still has to protect schema access and file permissions. */
#include <sqlite3ext.h>
SQLITE_EXTENSION_INIT1
#include <openssl/evp.h>
#include <stdio.h>

static void ledger_hash(sqlite3_context *ctx, int argc, sqlite3_value **argv) {
    (void)argc;
    const unsigned char *prev = sqlite3_value_text(argv[0]);
    const unsigned char *body = sqlite3_value_text(argv[1]);
    if (!prev || sqlite3_value_bytes(argv[0]) != 64 || !body) {
        sqlite3_result_error(ctx, "expected previous digest and text", -1);
        return;
    }
    unsigned char digest[32];
    char out[65];
    EVP_MD_CTX *md = EVP_MD_CTX_new();
    int ok = md && EVP_DigestInit_ex(md, EVP_sha256(), NULL)
        && EVP_DigestUpdate(md, prev, 64)
        && EVP_DigestUpdate(md, body, sqlite3_value_bytes(argv[1]))
        && EVP_DigestFinal_ex(md, digest, NULL);
    EVP_MD_CTX_free(md);
    if (!ok) {
        sqlite3_result_error(ctx, "SHA-256 failed", -1);
        return;
    }
    for (int i = 0; i < 32; i++) snprintf(out + i * 2, 3, "%02x", digest[i]);
    sqlite3_result_text(ctx, out, 64, SQLITE_TRANSIENT);
}

static const char schema[] =
    "CREATE TABLE IF NOT EXISTS main.ledger_entries("
    " seq INTEGER PRIMARY KEY, body TEXT NOT NULL, hash TEXT NOT NULL) STRICT;"
    "CREATE VIEW IF NOT EXISTS main.ledger AS SELECT * FROM ledger_entries;"
    "CREATE TRIGGER IF NOT EXISTS main.ledger_append INSTEAD OF INSERT ON ledger BEGIN "
    " INSERT INTO ledger_entries VALUES("
    " (SELECT coalesce(max(seq),0)+1 FROM ledger_entries), NEW.body,"
    " ledger_hash(coalesce((SELECT hash FROM ledger_entries ORDER BY seq DESC LIMIT 1),"
    " lower(hex(zeroblob(32)))), NEW.body)); END;"
    "CREATE TRIGGER IF NOT EXISTS main.ledger_guard BEFORE INSERT ON ledger_entries BEGIN "
    " SELECT raise(ABORT,'invalid link') WHERE"
    " NEW.seq != (SELECT coalesce(max(seq),0)+1 FROM ledger_entries)"
    " OR NEW.hash IS NOT ledger_hash(coalesce("
    " (SELECT hash FROM ledger_entries ORDER BY seq DESC LIMIT 1),lower(hex(zeroblob(32)))), NEW.body); END;"
    "CREATE TRIGGER IF NOT EXISTS main.ledger_fixed BEFORE UPDATE ON ledger_entries BEGIN "
    " SELECT raise(ABORT,'append only'); END;"
    "CREATE TRIGGER IF NOT EXISTS main.ledger_persistent BEFORE DELETE ON ledger_entries BEGIN "
    " SELECT raise(ABORT,'append only'); END;"
    "CREATE VIEW IF NOT EXISTS main.ledger_errors AS SELECT a.seq FROM ledger_entries a"
    " LEFT JOIN ledger_entries b ON a.seq=b.seq+1 WHERE a.seq<1 OR (a.seq>1 AND b.seq IS NULL)"
    " OR a.hash IS NOT ledger_hash(coalesce(b.hash,lower(hex(zeroblob(32)))),a.body);";

int sqlite3_ledger_init(sqlite3 *db, char **error, const sqlite3_api_routines *api) {
    SQLITE_EXTENSION_INIT2(api);
    if (sqlite3_libversion_number() < 3037000) {
        *error = sqlite3_mprintf("Requires SQLite 3.37+");
        return SQLITE_ERROR;
    }
    int rc = sqlite3_create_function(db, "ledger_hash", 2,
        SQLITE_UTF8 | SQLITE_DETERMINISTIC | SQLITE_INNOCUOUS, NULL, ledger_hash, NULL, NULL);
    if (rc != SQLITE_OK) return rc;
    rc = sqlite3_exec(db, "SAVEPOINT install_ledger", NULL, NULL, error);
    if (rc != SQLITE_OK) return rc;
    rc = sqlite3_exec(db, schema, NULL, NULL, error);
    if (rc != SQLITE_OK) {
        sqlite3_exec(db, "ROLLBACK TO install_ledger; RELEASE install_ledger", NULL, NULL, NULL);
        return rc;
    }
    return sqlite3_exec(db, "RELEASE install_ledger", NULL, NULL, error);
}

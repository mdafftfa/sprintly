// tests/testDatabase.js
// Helper untuk menentukan URL database khusus test.
//
// Test TIDAK BOLEH menyentuh database development. Karena itu URL test
// diturunkan dengan menambahkan akhiran "_test" pada nama database di
// DATABASE_URL, mis:
//   .../agsatu_taskmanager       -> .../agsatu_taskmanager_test
// Bisa juga di-override lewat env TEST_DATABASE_URL (tetap wajib berakhiran
// "_test"). Kalau nama database hasil turunan tidak berakhiran "_test",
// helper ini melempar error dan test dibatalkan sama sekali.

const TEST_DB_SUFFIX = "_test";

function getTestDatabaseUrl() {
  const override = process.env.TEST_DATABASE_URL;
  const base = override || process.env.DATABASE_URL;

  if (!base) {
    throw new Error(
      "DATABASE_URL (atau TEST_DATABASE_URL) tidak ditemukan. Test dibatalkan.",
    );
  }

  const url = override
    ? override
    : base.replace(/(\/[^/?]+)(\?|$)/, `$1${TEST_DB_SUFFIX}$2`);

  const match = url.match(/\/([^/?]+)(\?|$)/);
  const dbName = match ? match[1] : null;

  if (!dbName || !dbName.endsWith(TEST_DB_SUFFIX)) {
    throw new Error(
      `Test dibatalkan: database "${dbName}" bukan database test (nama harus berakhiran "${TEST_DB_SUFFIX}").`,
    );
  }

  return url;
}

// Untuk logging saja: sembunyikan password.
function maskDatabaseUrl(url) {
  return url.replace(/:[^:@/]*@/, ":***@");
}

module.exports = { getTestDatabaseUrl, maskDatabaseUrl, TEST_DB_SUFFIX };

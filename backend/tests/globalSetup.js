// tests/globalSetup.js
// Menyiapkan skema database test sebelum seluruh test berjalan.
//
// Hanya menyentuh database test (nama berakhiran "_test", lihat
// tests/testDatabase.js). Perintah yang dipakai adalah `prisma db push`
// terhadap database test — bukan `prisma migrate reset`, dan tidak pernah
// dijalankan terhadap database development.

const path = require("path");
const { execFileSync } = require("child_process");
const dotenv = require("dotenv");

const backendRoot = path.join(__dirname, "..");
dotenv.config({ path: path.join(backendRoot, ".env") });

const { getTestDatabaseUrl, maskDatabaseUrl } = require("./testDatabase");

// Dependency di monorepo ini di-hoist ke node_modules root, jadi CLI prisma
// tidak selalu ada di backend/node_modules/.bin. Resolve lewat Node supaya
// test tetap jalan baik dependency-nya hoisted maupun tidak.
const prismaCli = require.resolve("prisma/build/index.js");

module.exports = async () => {
  const testDatabaseUrl = getTestDatabaseUrl();
  console.log(
    `[jest globalSetup] menyiapkan database test: ${maskDatabaseUrl(testDatabaseUrl)}`,
  );

  // --accept-data-loss diperlukan karena `db push` selalu memperingatkan
  // penambahan unique constraint (mis. notifications(user_id, dedupe_key)),
  // padahal kolomnya baru & nullable. Aman di sini: URL sudah divalidasi
  // wajib berakhiran "_test" oleh getTestDatabaseUrl(), jadi yang disentuh
  // hanya database test yang memang dibuang-buang.
  execFileSync(
    process.execPath,
    [prismaCli, "db", "push", "--skip-generate", "--accept-data-loss"],
    {
      cwd: backendRoot,
      env: { ...process.env, DATABASE_URL: testDatabaseUrl },
      stdio: "inherit",
    },
  );
};

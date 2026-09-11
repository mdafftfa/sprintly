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

module.exports = async () => {
  const testDatabaseUrl = getTestDatabaseUrl();
  console.log(
    `[jest globalSetup] menyiapkan database test: ${maskDatabaseUrl(testDatabaseUrl)}`,
  );

  execFileSync(
    path.join(backendRoot, "node_modules", ".bin", "prisma"),
    ["db", "push", "--skip-generate"],
    {
      cwd: backendRoot,
      env: { ...process.env, DATABASE_URL: testDatabaseUrl },
      stdio: "inherit",
    },
  );
};

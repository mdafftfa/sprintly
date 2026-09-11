// tests/jest.config.js
const path = require("path");

const backendRoot = path.join(__dirname, "..");

module.exports = {
  rootDir: backendRoot,
  testEnvironment: "node",
  testMatch: ["<rootDir>/tests/**/*.test.js"],
  setupFiles: ["<rootDir>/tests/setupEnv.js"],
  globalSetup: "<rootDir>/tests/globalSetup.js",
  testTimeout: 30000,
  // Ringkasan singkat yang gampang dibaca saat `npm test`.
  verbose: true,
};

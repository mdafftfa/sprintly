// src/config/env.js
const dotenv = require('dotenv');
dotenv.config();

const env = {
  port: parseInt(process.env.PORT, 10) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL,
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  gitea: {
    baseUrl: process.env.GITEA_BASE_URL || 'https://gitea.agsatu.net',
    webhookSecret: process.env.GITEA_WEBHOOK_SECRET,
  },
  patEncryptionKey: process.env.PAT_ENCRYPTION_KEY,
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
};

// Validate required env vars on startup
const required = ['DATABASE_URL', 'JWT_SECRET', 'PAT_ENCRYPTION_KEY'];
const missing = required.filter((k) => !env[k] && !process.env[k]);
if (missing.length > 0) {
  console.error(`Missing required env vars: ${missing.join(', ')}`);
  if (env.nodeEnv !== 'development') process.exit(1);
}

module.exports = env;

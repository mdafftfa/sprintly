// src/utils/crypto.js
const crypto = require('crypto');
const env = require('../config/env');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const TAG_LENGTH = 16;
const KEY_LENGTH = 32;

function getKey() {
  if (!env.patEncryptionKey) {
    throw new Error('PAT_ENCRYPTION_KEY not configured');
  }
  const key = Buffer.from(env.patEncryptionKey, 'hex');
  if (key.length !== KEY_LENGTH) {
    throw new Error(`PAT_ENCRYPTION_KEY must be ${KEY_LENGTH} bytes hex (got ${key.length} bytes)`);
  }
  return key;
}

/**
 * Encrypt a plaintext string (Gitea PAT) using AES-256-GCM.
 * Returns a hex string containing: iv + authTag + ciphertext.
 */
function encrypt(plaintext) {
  if (!plaintext) return null;
  const key = getKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString('hex');
}

/**
 * Decrypt a hex-encoded encrypted value back to plaintext.
 */
function decrypt(encryptedHex) {
  if (!encryptedHex) return null;
  const key = getKey();
  const buf = Buffer.from(encryptedHex, 'hex');
  if (buf.length < IV_LENGTH + TAG_LENGTH) {
    throw new Error('Invalid encrypted data');
  }
  const iv = buf.subarray(0, IV_LENGTH);
  const tag = buf.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH);
  const ciphertext = buf.subarray(IV_LENGTH + TAG_LENGTH);
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}

module.exports = { encrypt, decrypt };

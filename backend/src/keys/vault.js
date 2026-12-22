import crypto from 'crypto';
import { validateVaultSecret, vaultKey } from './secrets.js';
export { validateVaultSecret };
const ALGORITHM = 'aes-256-gcm';

/**
 * Encrypt API key using AES-256-GCM
 * @param {string} plainKey
 * @returns {string} iv:authTag:encryptedText in hex
 */
export function encryptApiKey(plainKey) {
  validateVaultSecret();
  if (!plainKey || typeof plainKey !== 'string') {
    throw new Error('Invalid key provided for encryption');
  }
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, vaultKey(), iv);

  let encrypted = cipher.update(plainKey, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');

  return `${iv.toString('hex')}:${authTag}:${encrypted}`;
}

/**
 * Decrypt API key using AES-256-GCM
 * @param {string} encryptedPayload
 * @returns {string} plainKey
 */
export function decryptApiKey(encryptedPayload) {
  validateVaultSecret();
  if (!encryptedPayload || !encryptedPayload.includes(':')) {
    throw new Error('Invalid encrypted payload format');
  }
  const [ivHex, authTagHex, encryptedHex] = encryptedPayload.split(':');
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');

  const decipher = crypto.createDecipheriv(ALGORITHM, vaultKey(), iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}

/**
 * Mask key to return only last 4 chars
 */
export function maskKey(plainKey) {
  if (!plainKey) return '';
  const trimmed = plainKey.trim();
  const last4 = trimmed.slice(-4);
  return `****...${last4}`;
}

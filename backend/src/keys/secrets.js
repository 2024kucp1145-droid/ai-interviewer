import 'dotenv/config';
import { createHash, randomBytes } from 'node:crypto';

// Reject the published development defaults without keeping their values here.
const digest = (value) => createHash('sha256').update(value).digest('hex');
const production = () => process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
const validJwt = (value) =>
  value?.trim().length >= 32 &&
  digest(value.trim()) !== '2be3f7cd739ca7cc44ae073b9ac6c7ac92af312424489bfaa954835a98ffd5d9';
const validVault = (value) =>
  /^[a-f0-9]{64}$/i.test(value || '') &&
  digest(value.toLowerCase()) !==
    '3fad20fa27f111f0817a95011949016550c5b6a27af974b0db168507e1e2c3fe';
export function validateJwtSecret() {
  if (production() && !validJwt(process.env.JWT_SECRET))
    throw Error('SECURITY: JWT_SECRET must be a unique secret of at least 32 characters.');
}
export function validateVaultSecret() {
  if (production() && !validVault(process.env.ENCRYPTION_MASTER_KEY))
    throw Error('SECURITY: ENCRYPTION_MASTER_KEY must be a non-default 64-char hex string.');
}
if (!production() && !validJwt(process.env.JWT_SECRET))
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
export const signingSecret = process.env.JWT_SECRET;
const ephemeralTestKey = randomBytes(32);
export function vaultKey() {
  const key = process.env.ENCRYPTION_MASTER_KEY;
  if (validVault(key)) return Buffer.from(key, 'hex');
  if (process.env.NODE_ENV === 'test' && !process.env.VERCEL) return ephemeralTestKey;
  throw Error('Configure a unique ENCRYPTION_MASTER_KEY before using the key vault.');
}

import os from 'os';

export const MAX_JUDGE_OUTPUT_BYTES = 1024 * 1024; // 1 MB cap per stream

/**
 * Minimal environment for compiler/interpreter subprocesses (no app secrets).
 */
export function buildSafeChildEnv() {
  const env = {
    LANG: 'C.UTF-8',
    TMP: os.tmpdir(),
    TEMP: os.tmpdir(),
  };
  if (process.env.PATH) env.PATH = process.env.PATH;
  if (process.platform === 'win32' && process.env.SystemRoot) {
    env.SystemRoot = process.env.SystemRoot;
  }
  return env;
}

/**
 * Node 20+ supports --permission to block fs, child_process, and worker_threads.
 */
export function supportsNodePermissionFlag() {
  const major = Number(String(process.versions?.node || '0').split('.')[0]);
  return Number.isFinite(major) && major >= 20;
}

/**
 * Append chunk to buffer while enforcing a hard byte cap.
 */
export function appendCappedOutput(current, chunk, maxBytes = MAX_JUDGE_OUTPUT_BYTES) {
  if (current.length >= maxBytes) return current;
  const text = typeof chunk === 'string' ? chunk : chunk.toString('utf8');
  const remaining = maxBytes - current.length;
  return text.length <= remaining ? current + text : current + text.slice(0, remaining);
}

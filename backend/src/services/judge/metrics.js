/**
 * Deep Equality Comparison Helper
 */
export function deepEqual(a, b) {
  if (a === b) return true;
  if (typeof a !== typeof b) return false;
  if (a == null || b == null) return a === b;

  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    // For 2D array of arrays like 3Sum where order inside triplets might differ
    if (a.length > 0 && Array.isArray(a[0])) {
      const normalize = (arr) => arr.map((sub) => [...sub].sort((x, y) => x - y)).sort();
      return JSON.stringify(normalize(a)) === JSON.stringify(normalize(b));
    }
    for (let i = 0; i < a.length; i++) {
      if (!deepEqual(a[i], b[i])) return false;
    }
    return true;
  }

  if (typeof a === 'object') {
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length) return false;
    for (const key of keysA) {
      if (!deepEqual(a[key], b[key])) return false;
    }
    return true;
  }

  return false;
}

export function clampLimits(limits = {}) {
  const rawTime = Number(limits.timeLimitMs ?? limits.time_limit_ms ?? 2000);
  const rawMem = Number(limits.memoryLimitMb ?? limits.memory_limit_mb ?? 256);
  return {
    timeLimitMs: Math.min(15000, Math.max(200, Number.isFinite(rawTime) ? rawTime : 2000)),
    memoryLimitMb: Math.min(1024, Math.max(16, Number.isFinite(rawMem) ? rawMem : 256)),
  };
}

export function finalizeJudgeMetrics(result, limits) {
  const runtimeMs = Math.max(1, Number(result.runtimeMs) || 1);
  const memNum = Number(result.memoryMb);
  const memoryMb = Number.isFinite(memNum) ? Number(memNum.toFixed(2)) : 0;
  let verdict = result.verdict;
  let status = result.status;
  let error = result.error;

  if (verdict !== 'COMPILE_ERROR' && verdict !== 'RUNTIME_ERROR') {
    if (verdict === 'TIME_LIMIT_EXCEEDED' || runtimeMs > limits.timeLimitMs) {
      verdict = 'TIME_LIMIT_EXCEEDED';
      status = 'Time Limit Exceeded';
      error =
        error ||
        `Execution exceeded configured time limit (${runtimeMs}ms > ${limits.timeLimitMs}ms)`;
    } else if (verdict === 'MEMORY_LIMIT_EXCEEDED' || memoryMb > limits.memoryLimitMb) {
      verdict = 'MEMORY_LIMIT_EXCEEDED';
      status = 'Memory Limit Exceeded';
      error =
        error ||
        `Memory usage exceeded configured limit (${memoryMb}MB > ${limits.memoryLimitMb}MB)`;
    }
  }

  return {
    ...result,
    verdict,
    status,
    error,
    runtimeMs,
    memoryMb: memoryMb.toFixed(2),
    timeLimitMs: limits.timeLimitMs,
    memoryLimitMb: limits.memoryLimitMb,
  };
}

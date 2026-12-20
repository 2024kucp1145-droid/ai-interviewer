import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import os from 'os';

/**
 * Python Judge (Executes in Python 3 subprocess with configurable timeout & real ru_maxrss memory)
 */
export async function judgePython(suite, userCode, startTime, limits) {
  let fnName = suite.functionName?.py || '';
  if (!fnName) {
    const m = /def\s+([A-Za-z_]\w*)\s*\(/.exec(userCode);
    fnName = m ? m[1] : 'solve';
  }
  const cases = Array.isArray(suite.cases) ? suite.cases : [];
  const tempDir = os.tmpdir();
  const runnerFile = path.join(
    tempDir,
    `lc_judge_${Date.now()}_${Math.random().toString(36).substring(7)}.py`,
  );

  const harnessCode = `
import sys
import json
import time
import resource

t_exec_start = time.perf_counter()

# Candidate code:
${userCode}

cases = ${JSON.stringify(cases)}
fn = globals().get('${fnName}')

if not fn:
    mem_mb = round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024.0, 2)
    print(json.dumps({
        "error": "Function '${fnName}' not found in Python script. Please maintain def ${fnName}(...)",
        "memoryMb": mem_mb
    }))
    sys.exit(0)

if len(cases) == 0:
    mem_mb = round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024.0, 2)
    dur_ms = max(1, round((time.perf_counter() - t_exec_start) * 1000, 2))
    print(json.dumps({
        "passedCount": 1,
        "totalCount": 1,
        "runtimeMs": dur_ms,
        "memoryMb": mem_mb,
        "cases": [{"id": 1, "type": "Compilation & Syntax Check", "passed": True, "input": "${fnName}", "expected": "Valid Python function", "actual": "Loaded cleanly", "durationMs": dur_ms}]
    }))
    sys.exit(0)

results = []
passed_count = 0

for tc in cases:
    inp = tc.get('input') or {}
    expected = tc.get('expected')
    t_start = time.perf_counter()
    try:
        args = list(inp.values()) if isinstance(inp, dict) else [inp]
        actual = fn(*args)
        t_dur = max(0.01, round((time.perf_counter() - t_start) * 1000, 2))

        if isinstance(expected, list) and len(expected) > 0 and isinstance(expected[0], list) and isinstance(actual, list):
            try:
                passed = sorted([sorted(x) for x in actual]) == sorted([sorted(x) for x in expected])
            except Exception:
                passed = (actual == expected)
        else:
            passed = (actual == expected)

        if passed:
            passed_count += 1

        results.append({
            "id": tc["id"],
            "type": tc.get("type", "Test"),
            "passed": bool(passed),
            "input": inp,
            "expected": expected,
            "actual": actual,
            "durationMs": t_dur
        })
    except Exception as e:
        results.append({
            "id": tc["id"],
            "type": tc.get("type", "Test"),
            "passed": False,
            "input": inp,
            "expected": expected,
            "actual": f"Exception: {str(e)}",
            "durationMs": round((time.perf_counter() - t_start) * 1000, 2)
        })

mem_mb = round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024.0, 2)
dur_ms = max(1, round((time.perf_counter() - t_exec_start) * 1000, 2))
print(json.dumps({
    "passedCount": passed_count,
    "totalCount": len(cases),
    "runtimeMs": dur_ms,
    "memoryMb": mem_mb,
    "cases": results
}))
`;

  const runWithCmd = (cmd) =>
    new Promise((resolve) => {
      try {
        fs.writeFileSync(runnerFile, harnessCode, 'utf8');
        const proc = spawn(cmd, [runnerFile]);
        let stdout = '';
        let stderr = '';
        let timedOut = false;

        const timer = setTimeout(() => {
          timedOut = true;
          try {
            proc.kill('SIGKILL');
          } catch {}
        }, limits.timeLimitMs);

        proc.stdout.on('data', (data) => {
          stdout += data.toString();
        });
        proc.stderr.on('data', (data) => {
          stderr += data.toString();
        });

        proc.on('close', (code) => {
          clearTimeout(timer);
          try {
            fs.unlinkSync(runnerFile);
          } catch {}

          if (timedOut) {
            resolve({
              verdict: 'TIME_LIMIT_EXCEEDED',
              status: 'Time Limit Exceeded',
              passedCount: 0,
              totalCount: cases.length || 1,
              runtimeMs: limits.timeLimitMs + 1,
              memoryMb: '16.00',
              error: `Python execution exceeded ${limits.timeLimitMs}ms time limit`,
              cases: [],
            });
            return;
          }

          if (code !== 0 && stderr && !stdout.trim()) {
            resolve({
              verdict: 'RUNTIME_ERROR',
              status: 'Runtime Error',
              passedCount: 0,
              totalCount: cases.length || 1,
              runtimeMs: Date.now() - startTime,
              memoryMb: '15.00',
              error: stderr
                .split('\n')
                .filter((l) => l.trim())
                .slice(-4)
                .join('\n'),
              cases: [],
            });
            return;
          }

          try {
            const parsed = JSON.parse(stdout.trim());
            if (parsed.error) {
              resolve({
                verdict: 'COMPILE_ERROR',
                status: 'Compilation / Name Error',
                passedCount: 0,
                totalCount: cases.length || 1,
                runtimeMs: Date.now() - startTime,
                memoryMb: String(parsed.memoryMb ?? '14.50'),
                error: parsed.error,
                cases: [],
              });
              return;
            }

            const totalCount = parsed.totalCount || cases.length || 1;
            const passedCount = parsed.passedCount || 0;
            const verdict = passedCount === totalCount ? 'ACCEPTED' : 'WRONG_ANSWER';

            resolve({
              verdict,
              status: verdict === 'ACCEPTED' ? 'Accepted' : 'Wrong Answer',
              passedCount,
              totalCount,
              runtimeMs: parsed.runtimeMs
                ? Math.max(1, Math.round(parsed.runtimeMs))
                : Math.max(1, Date.now() - startTime),
              memoryMb: String(parsed.memoryMb ?? '15.00'),
              cases: parsed.cases || [],
            });
          } catch {
            resolve({
              verdict: 'RUNTIME_ERROR',
              status: 'Execution Failed',
              passedCount: 0,
              totalCount: cases.length || 1,
              runtimeMs: Date.now() - startTime,
              memoryMb: '15.00',
              error: (stderr || stdout || 'Failed to parse execution output').slice(0, 600),
              cases: [],
            });
          }
        });

        proc.on('error', (err) => {
          clearTimeout(timer);
          try {
            fs.unlinkSync(runnerFile);
          } catch {}
          resolve({
            __enoent: err.code === 'ENOENT',
            verdict: 'COMPILE_ERROR',
            status: 'Python Engine Unavailable',
            passedCount: 0,
            totalCount: cases.length || 1,
            runtimeMs: Date.now() - startTime,
            memoryMb: '0',
            error: err.message,
            cases: [],
          });
        });
      } catch (err) {
        resolve({
          verdict: 'RUNTIME_ERROR',
          status: 'Runner Error',
          passedCount: 0,
          totalCount: cases.length || 1,
          runtimeMs: Date.now() - startTime,
          memoryMb: '0',
          error: err.message,
          cases: [],
        });
      }
    });

  const py3Res = await runWithCmd('python3');
  if (py3Res.__enoent) {
    return runWithCmd('python');
  }
  return py3Res;
}

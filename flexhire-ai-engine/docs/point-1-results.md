# Prompt-to-interview studio results

Scope is the independent local studio. No production data, hosted database or deployment was used.

## Accuracy

| Suite | Passed | What it measures |
| --- | ---: | --- |
| Initial Groq interpreter | 25/30 | Exact intent list. One invalid result. |
| Updated local routing plus Groq | 30/30 | Same prompts after fixes. 14 model calls, 24,011 tokens. This is a regression run. |
| Additional synthetic prompts | 19/20 | First pass on a different set, 7 model calls. Advice was treated as a request to create and add questions. |
| Local command matrix | 2,600/2,600 | 404 distinct messages with varied draft sizes, order, timing, locking and reference checks. Initial result 2,249/2,600 before correcting comma plus then. |

The additional set was authored for this project. One case accepted either a direct response or draft inspection. The advice failure was later retested in isolation and returned advice without a draft change. No broader score is inferred. The model runs classify operations, not answer correctness, fairness, scoring validity or a complete interview. No candidate records were used.

## Verification and usage

- A synthetic PDF was extracted in Chromium and used to build a draft. PDF or job description is available on the first step and in the overflow menu. Review up to 2,400 characters before choosing AI. Text PDFs only, 5 MB and 15 pages maximum. PDF.js uses the existing local dependency. No OCR.
- Preview a spoken question, enter a practice answer and request a follow-up. Up to three probes are available. A live AI test asked about missing indexes after an answer on query plans. Saved follow-ups and general prompts can be used if the AI fails. Actual microphone recognition depends on browser permissions and was not tested with a physical microphone.
- Coding task > Try prompt > Generate and check. A generated program originally parsed the input twice. After changing the runtime instructions, all eight synthetic cases for summing positive even integers matched the JavaScript solution and an independent Python calculation. Checks show agreement on examples, not a proof. Verify tests runs a separate solver. Verification is rechecked against server memory on export. Unchecked cases require reviewer attention.
- Public GitHub analysis reads up to three filtered source files plus two documents at a pinned tree. Multi-file tests used mocked repository responses. No repository code is run.
- Draft memory stores up to 250 short edit notes per draft in browser IndexedDB. Sparse lexical vectors retrieve up to four similar notes. This is not a hosted embedding service. No cross-device sync. Preferences and recent chat remain separate. Use Draft memory to disable and clear notes.
- Free-plan burst control, provider cooldowns and explicit errors limit retries. Other applications can still use shared quota.

## Reproduction

Run benchmark_local.py for the local matrix. Run pytest with STUDIO_OFFLINE=1. For offline browser checks start the isolated server on 8177, set STUDIO_URL to http://127.0.0.1:8177 and run ui_check.py and check_planning.py. The optional evaluate.py, evaluate.py --hybrid and check_intents.py runs use model quota. Results may vary.

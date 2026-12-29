# Local interview planner
Keep the studio's browser draft as the source of truth. Use a stateless FastAPI turn endpoint, validate model proposals against stable IDs, and send back a candidate draft. The browser checks the original revision and confirms replacement or bulk removal before applying it. Approval remains a separate local export.

- engine/turn.py and engine/prompts handle context, interpretation, content checks and proposed changes.
- static/turn.js connects the existing editor and local history. Preserve the manual, coding and repository tools.
- test_turn.py exercises the model contract with a fake provider. ui_check.py covers local Chrome.
- Future production integration needs authenticated durable storage and real provider evaluation.

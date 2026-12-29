# Prompt interviews

Open /app/interviews?create=1 after recruiter login. Create, templates, edit and Round 2 open the same studio. Interview settings are collected in chat. Review the proposed questions, timings and levels, then save. The website creates ordinary invitation links. The Performance review action opens the latest 20 completed attempts. Existing standard interviews run in their original mode until explicitly edited and saved.

## Local
Use the existing engine virtual environment and the normal Express and Vite processes. Express runs website.py as a private child on demand. STUDIO_PYTHON can point to a specific interpreter. A stable ENCRYPTION_MASTER_KEY is required. The independent studio on 8176 remains separate. Run node tests/test_studio.mjs for the isolated offline smoke test.

## Hosting
Before enabling this build on Postgres, apply backend/src/db/studio.sql as the backend database owner. Keep direct client access disabled. Set a stable ENCRYPTION_MASTER_KEY in Express. Vercel runs api/prompt_runtime.py alongside Express. Server-to-server requests are signed using a purpose-specific key derived from the production vault key. Use the same project environment for both functions. For an optional external server, run the Python service from flexhire-ai-engine with uvicorn website:bridge behind HTTPS, with the dependencies listed in requirements.txt and the approved provider credentials. Configure STUDIO_SERVICE_URL on Node and a matching randomly generated STUDIO_BRIDGE_SECRET of at least 32 characters on both services. Never expose either credential to Vite. The browser communicates only with Express.

Include the Pyodide assets in the web runtime and engine for notebook mode. The service keeps no durable session data. The Express backend stores encrypted plans, checkpoints and reports. Review retention and test the actual production database, service limits, notebook assets, resume flow and proctoring before release.

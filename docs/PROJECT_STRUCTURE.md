# FlexHire source map

Use `npm run source:tree` for a complete, current list of source files. Start with these folders when making changes.

## Frontend

```text
frontend/src/
├── main.tsx, App.tsx               React bootstrap, routes and access checks
├── pages/
│   ├── public/                     Home, pricing, blog, careers, legal and shared reports
│   ├── auth/                       Sign-in and callback
│   ├── candidate/                  Entry, registration, consent, checks, live room and results
│   ├── app/                        Recruiter pages for interviews, results, candidates and billing
│   └── admin/                      Sign-in, overview, user controls, billing and settings
├── components/
│   ├── app/
│   │   ├── interviews/             Creation modal, interview tools, previews and sharing
│   │   ├── wizard/                  Step views, role picker, draft button and useRoleWizard
│   │   ├── candidates/              Pipeline, comparison, dossier and reports
│   │   ├── dossier/                 Evidence formatting and report types
│   │   └── billing/                 Checkout
│   ├── admin/cms/                   Content editor, formatting toolbar and publication library
│   ├── home/, layout/, shared/      Marketing sections, page shells and shared controls
│   ├── auth/, billing/, candidate/  Feature-specific widgets
│   ├── dashboards/, support/        Job tracking, support inbox and assistant
│   ├── ui/, reactbits/, micro/      Reusable controls and animation components
│   └── effects/, watermelon/        WebGL effects, shaders and demo widgets
├── styles/                          CSS map below
├── assets/                          Local fonts and imagery
├── hooks/, contexts/                Shared browser state, theme and authentication
└── data/, types/, lib/, registry/   Catalogs, interfaces, API clients and utilities
```

The candidate screen uses [useCandidatePortal](../frontend/src/pages/candidate/useCandidatePortal.tsx) to keep recording, timers and session state alive across stages. Edit only the relevant stage view for a markup change. The [wizard](../frontend/src/components/app/interviews/RoleWizardModal.tsx) keeps the step order and renders the step views from [wizard](../frontend/src/components/app/wizard).

## Styling

```text
frontend/src/styles/
├── index.css               Main import order for the active React app
├── base/                   Tokens, fonts, resets, containers, buttons and cards
├── layout/                 Workspace layout, navigation and shared surfaces
├── public/                 Landing page workflow and capability grids
├── candidate/              Interview progress
├── recruiter/              Forms, profile, templates and dashboard
├── admin/                  Rich content and CMS editor
├── components/             Support and React Bits component styles
├── effects/                Pendulum animation
└── legacy.css              Secondary Tailwind entry for older widgets
```

Keep global overrides in [index.css](../frontend/src/styles/index.css) in cascade order. Component styles are imported where needed. The public CSS and JS filenames are stable URLs. The Vite build replaces generated HTML and bundles.

## Backend and integrations

```text
backend/src/
├── server.js                Middleware, route registration, SPA fallback and startup
├── routes/                  Recruiter, jobs, question bank, speech, interviews and exports
├── admin/routes/            Admin authentication, activity, team, CMS and operations
├── billing/routes/          Orders, verification, Stripe, Razorpay and invoices
├── auth/, keys/, middleware/ Sessions, OTP, key storage and rate limits
├── interview/               Engine, results, session recovery, proctoring and question selection
│   └── catalog/             Company questions by subject
├── ai/, reports/            Provider calls, role drafts, evidence scoring and reports
├── candidate/, support/     Profiles and support workflows
├── db/                      SQLite, Postgres, schemas and migrations
└── services/
    ├── voice/               Deepgram, WaveNet and backup speech
    ├── notifications/       Mail, invitations and webhooks
    ├── security/            CAPTCHA, admin OTP and sanitization
    ├── platform/            Activity, configuration, SEO and monitoring
    ├── documents/           Resume parsing
    ├── catalog/, judge/     Coding problems, language runners and scoring
    └── sync/                Account, job, interview and report persistence

api/                         Vercel entry
mcp/                         MCP server and HTTP transport
├── tools/                   Interview, candidate, evaluation, coding and system tools
├── prompts/                 Prompt templates
└── resources/               Resource handlers
tests/                       Integration suites and synthetic fixtures
scripts/                     Builds, imports, benchmarks and maintenance commands
docs/                        Deployment, operations and product guides
```

## Checks

- `npm ci` installs the pinned formatter and build dependencies.
- `npm run format` applies Prettier to maintained JS, TS, JSX, TSX, CSS, HTML, JSON, Markdown and configuration files. `npm run format:check` reports drift without writing.
- `npm run typecheck` checks React and TypeScript. `npm run build` regenerates the static frontend.
- `npm test` runs the core and turn suites. Use a disposable test database with `NODE_ENV=test`, `SQLITE_TEST_PATH=:memory:` and no live service credentials. HTTP suites that share fixtures across processes need a separate temporary SQLite file.

Prettier skips credentials, lockfiles, historical backups, vendor code, generated bundles and local data. SQL files use their existing dialect formatting. Template literals containing prompts, shaders and executable snippets keep their embedded language formatting.

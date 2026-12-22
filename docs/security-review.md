# FlexHire security review

Review base was netizen/main at 28d5d20. This is a defensive review of the code and deployment settings available in the workspace. No active tests were sent to the public service.

## Before production

1. Check the server-only JWT_SECRET and ENCRYPTION_MASTER_KEY in the matching Vercel project for preview and production. The build and API reject missing values and the old public defaults. Use independent random secrets, at least 32 characters for signing and 32 bytes represented as 64 hex characters for the vault. Never use VITE_ variables for secrets. Changing the signing key invalidates signed sessions and links. Back up and migrate existing encrypted records with the old key before changing the vault key. Do not replace it blindly.
2. Revoke and replace the previously shared Deepgram credential. Check provider usage. The history scan matched local signing and vault settings to published development defaults. The scan covered 3,926 text blobs across local Git refs. Matches in examples and generated files require context. This was a pattern scan, with no live credential validation or Git history rewrite.
3. Test on an isolated PostgreSQL deployment with mock mail delivery. Check signup, login, password reset, OAuth, tenant isolation, invitation acceptance, revocation and access after a cold start. A fresh OTP is needed after the release. Resending via /auth/resend-code now requires the pending signup token. For login and reset, repeat the original request.
4. Verify custom browser origins through CORS_ALLOWED_ORIGINS. Test checkout, third-party login, microphone, camera and fullscreen. Confirm private source maps are absent from public output.
5. Review removal semantics. Removing a non-owner suspends the workspace user and preserves the account history. Owners cannot be removed using this endpoint. Reinstatement requires administrator action.

## Evidence and residual work

- The isolated install returned zero npm audit findings after the unused Kokoro source worker and its dependency chain were retired. Vercel rebuilds generated assets. Old checked-in static bundles are not the release artifact.
- The TypeScript check, Vercel-style build and ten local suites passed. The security suite uses mock delivery and in-memory SQLite. It covers OTP replacement and reuse, distinct reset and login purposes, member revocation, reviewer permissions, unknown jobs, authentication headers, health redaction and rate limits. Tests do not establish live PostgreSQL or OAuth behavior.
- All 39 public Supabase tables had RLS enabled at inspection. Policy-by-policy access tests and privileged database role review remain open. No production data or schema was changed.
- IP limits are per process. Add shared limits at the gateway or in a durable store before scaling. The CSP limits framing, objects and base URLs. It does not yet restrict all scripts. Review legacy markup and API error bodies separately. Existing password hashes use bcrypt with cost 10. New native passwords use an eight-character minimum and a 72-byte maximum.
- The CI workflow remains manually triggered. Its job now generates disposable signing and vault keys. Run the broader integration suites before merging. The local incident test can log a storage warning during teardown when the in-memory database closes.

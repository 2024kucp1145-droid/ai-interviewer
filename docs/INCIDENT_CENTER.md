# Incident Center

Sign in as the platform owner and open `/admin#incidents`. The panel refreshes every five seconds. Dates use IST. Search applies to the current page. Expand an entry to see the organization when identified, the likely cause and the suggested fix. Start an investigation, reproduce the issue and record the verified fix before closing it.

## Production setup

1. Configure the existing admin PostgreSQL connection via `DATABASE_URL`. The app creates `flexhire_incidents` on first use. Verify the server role can create and access the table with row-level security enabled.
2. Set `INCIDENT_ALERT_EMAIL` and configure the existing SMTP or Resend sender.
3. For an eligible [Meta Groups API](https://developers.facebook.com/documentation/business-messaging/whatsapp/groups) sender, set `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TOKEN` and `INCIDENT_WHATSAPP_GROUP_ID`. Confirm the group ID belongs to the intended FlexHire group. A display name cannot identify a recipient.
4. Set `INCIDENT_ALERTS_ENABLED=true` on the production server and redeploy. Keep all settings out of client variables. Delivery is disabled in tests and Vercel previews. Check both channel indicators and verify actual receipt with the recipients. Accepted means the provider acknowledged the request. Retry failed or unconfigured deliveries from the incident after setup. A worker interrupted while sending may leave a sending status. Check provider logs before resending.

## Coverage and limits

- Captures API 5xx, 408, 413, 429, authenticated conflicts and permission failures, supported browser events and voice recovery. Browser reports are untrusted. A disconnected browser, a process crash or an outage before app startup can prevent reporting. Use external uptime monitoring for those gaps.
- Selected reads retry once after transient failures. Payments, answers and hiring decisions are never replayed by this mechanism. Automatic recovery confirms a successful retry or fallback for that request only.
- The highlighted location can be an exception, a browser frame or a response handler. Check its label and release before editing. Private JavaScript maps must stay outside the public build. Missing frames and unknown organizations are possible.
- Alerts include operational metadata and an organization identifier when available. Keep the group restricted to responders. Avoid putting secrets or candidate details into resolution notes. Establish a retention schedule for incident records.
- When storage fails, the backend logs a reference and attempts configured alerts directly. The panel cannot reconstruct lost records. There is no durable delivery queue.

## Verification

Run `node --test tests/test_incidents.mjs` in an isolated test environment with synthetic credentials and in-memory SQLite. Check the production build for public source maps and verify authenticated owner access after deployment.

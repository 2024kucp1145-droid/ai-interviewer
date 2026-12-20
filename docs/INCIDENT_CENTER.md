# Incident Center

Sign in as the platform owner and open `/admin#incidents`. The panel refreshes every five seconds. Dates use IST. Search applies to the current page. Expand an entry to see the organization when identified, the likely cause and the suggested fix. Start an investigation, reproduce the issue and record the verified fix before closing it.

## Production setup

1. Configure the existing admin PostgreSQL connection via `DATABASE_URL`. The app creates `flexhire_incidents` on first use. Verify the server role can create and access the table with row-level security enabled.
2. Set `INCIDENT_ALERT_EMAIL` and configure the existing SMTP or Resend sender.
3. Create a dedicated Telegram bot using /newbot in [BotFather](https://t.me/BotFather). Save TELEGRAM_BOT_TOKEN as a production secret. Use a bot without a webhook or polling service. Pairing reads its latest 100 updates and can discard older updates. Keep group privacy enabled.
4. Set `INCIDENT_ALERTS_ENABLED=true` on the production server and redeploy. Keep all settings out of client variables. Delivery is disabled in tests and Vercel previews. Check both channel indicators and verify actual receipt with the recipients. Accepted means the provider acknowledged the request. Retry failed or unconfigured deliveries from the incident after setup. A worker interrupted while sending may leave a sending status. Check provider logs before resending.

Once deployed, add the bot to a private group with permission to send messages. In Incident Center open Telegram alerts, generate the command, post it within 10 minutes, check the returned group name and ID, then choose Send test and connect. Confirm receipt in Telegram. Pairing stores only the group title, group ID and bot ID. If a group is upgraded to a supergroup with a different ID, disconnect and pair again. Database downtime can prevent Telegram delivery because the destination is stored there. Email remains independently configured.

## Coverage and limits

- Captures API 5xx, 408, 413, 429, authenticated conflicts and permission failures, supported browser events and voice recovery. Browser reports are untrusted. A disconnected browser, a process crash or an outage before app startup can prevent reporting. Use external uptime monitoring for those gaps.
- Selected reads retry once after transient failures. Payments, answers and hiring decisions are never replayed by this mechanism. Automatic recovery confirms a successful retry or fallback for that request only.
- The highlighted location can be an exception, a browser frame or a response handler. Check its label and release before editing. Private JavaScript maps must stay outside the public build. Missing frames and unknown organizations are possible.
- Alerts include operational metadata and an organization identifier when available. Keep the group restricted to responders. Avoid putting secrets or candidate details into resolution notes. Establish a retention schedule for incident records.
- When storage fails, the backend logs a reference and attempts configured alerts directly. The panel cannot reconstruct lost records. There is no durable delivery queue.

## Verification

Run `node --test tests/test_incidents.mjs` in an isolated test environment with synthetic credentials and in-memory SQLite. Check the production build for public source maps and verify authenticated owner access after deployment.

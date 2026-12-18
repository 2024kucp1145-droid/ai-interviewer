# FlexHire admin team

Open **Admin → Team** as the configured owner. Enter a teammate’s email, choose Developer or Administrator, and select **Send invitation**. The recipient chooses **Join with a code** on the admin sign-in page and verifies the invited email. Invitations expire after 48 hours. Sending a replacement invalidates the previous code.

Developers manage CMS pages and resources. Administrators also have read access to users, orders and coupons. Only the owner can invite people, grant access, change roles or revoke membership. Existing team members without a saved role keep per-session approval until the owner selects **Assign role**.

For each sign-in, compare the request ID with the teammate’s ID before issuing the one-time code. Share it privately. The request expires ten minutes after sign-in. A verified session lasts one hour.

- **End session** closes one session.
- **Change role** signs the member out everywhere and cancels outstanding codes.
- **Revoke access** also blocks future requests until the owner restores a role.
- **Cancel invitation** invalidates a pending invitation.

## Owner API

- `GET /api/admin/team` returns registered members, the owner and pending invitations.
- `POST /api/admin/invites` accepts email, permission (developer or administrator) and delivery (email for the dashboard).
- `DELETE /api/admin/invites/:id` cancels a pending invitation.
- `PATCH /api/admin/team/:id` accepts permission (developer, administrator or revoked).
- `POST /api/admin/access/:id` accepts only the assigned role when a role is saved.

The server stores roles in admin_team, keyed by normalized email. Production uses PostgreSQL with row-level security enabled. The owner is configured separately through ADMIN_EMAIL. No team endpoint can grant or revoke owner privileges.

# VELA deployment and domain setup

## Architecture

- Express serves the built React app and the account/chat API.
- SQLite stores users, sessions, conversations and messages.
- Every conversation belongs to either a signed-in `user_id` or a temporary `guest_id`.
- Every conversation read/write is scoped by the server-side session cookie. The browser never supplies the owner ID.
- Guests can send 3 messages across all companions. The 4th message is rejected with `AUTH_REQUIRED`.
- Signing up or signing in claims the current guest conversation so the first 3 messages are preserved.

## Required production environment

```env
NODE_ENV=production
HOST=0.0.0.0
PORT=8787
BASE_URL=https://your-domain.example
COOKIE_SECURE=true
GUEST_MESSAGE_LIMIT=3

AI_API_KEY=...
AI_BASE_URL=https://ark.cn-beijing.volces.com/api/v3
AI_MODEL=deepseek-v4-1-flash-261214
AI_THINKING=disabled
```

`BASE_URL` must be the exact public origin, including `https://`.

## Persistent storage

The database is stored at:

```text
/app/data/vela.sqlite
```

Use a persistent volume. Do not deploy this to a platform with an ephemeral filesystem, because accounts and conversations will disappear after a redeploy.

Back up the SQLite file and its WAL files:

```text
vela.sqlite
vela.sqlite-wal
vela.sqlite-shm
```

## Docker

```powershell
docker compose up -d --build
```

The app listens on port `8787`. Put Caddy, Nginx or a platform load balancer in front of it and terminate TLS there.

## Caddy example

```caddyfile
vela.example.com {
  reverse_proxy 127.0.0.1:8787
}
```

Set `COOKIE_SECURE=true` and `BASE_URL=https://vela.example.com`.

## Google sign-in

The code already supports Google OAuth. It becomes active when both values are present:

```env
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
```

In Google Cloud Console, create an OAuth 2.0 Web application and configure:

- Authorized JavaScript origin: `https://your-domain.example`
- Authorized redirect URI: `https://your-domain.example/api/auth/google/callback`

Restart the service after changing the values.

## Before opening to real users

1. Add email verification and password reset with an SMTP or transactional email provider.
2. Add rate limiting to login, signup and chat endpoints.
3. Add abuse reporting, content moderation and account deletion.
4. Replace stock portraits with licensed original character art.
5. Publish Terms of Service, Privacy Policy, 2257/18+ compliance pages and a data retention policy.
6. Move from SQLite to Postgres if you run more than one app instance.
7. Configure database backups and monitoring.

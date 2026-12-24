# VELA deployment and domain setup

## Live deployment

- Public site: `https://vela.quziostore.com`
- Render service: `vela-quzio-coup`
- Render URL: `https://vela-quzio-coup.onrender.com`
- Neon project: `vela-quzio` (`proud-union-72798961`, Singapore)
- DNS: Hostinger CNAME `vela` → `vela-quzio-coup.onrender.com`
- Render custom-domain verification: `verified`

## Selected free stack

- Public hostname: `vela.quziostore.com`
- App hosting: **Render Free Web Service** (`vela-quzio.onrender.com` expected)
- Database: **Neon Free Postgres**
- TLS/custom domain: Render managed certificate
- DNS: `quziostore.com` currently uses Shopify DNS; add one CNAME for `vela`

Render Free can spin down after 15 minutes without traffic. The first request after idle may take around a minute to wake the service. Neon keeps accounts and conversations durable while Render's filesystem is ephemeral.

The repo includes `render.yaml` for Blueprint deployment.

## Render + Neon setup

1. Create a free Neon project named `vela-quzio` in Singapore.
2. Claim the temporary project to your Neon account so it does not expire.
3. Copy the pooled `DATABASE_URL`.
3. Push this repository to GitHub.
4. In Render, create a new Blueprint from the repository.
5. Render will ask for the `sync: false` values:
   - `AI_API_KEY`
   - `DATABASE_URL`
   - optional Google OAuth credentials
6. After the service is live, open Render's custom domains page and add:

```text
vela.quziostore.com
```

Render will show the exact CNAME target, normally:

```text
vela-quzio.onrender.com
```

7. In Shopify Admin → Settings → Domains → `quziostore.com` → DNS settings, add:

```text
Type: CNAME
Name: vela
Value: <the exact target shown by Render>
```

Do not replace the existing apex A record or the `www` CNAME used by the Shopify store.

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

## Voice service

The app now supports a production Doubao/Volcengine TTS path while retaining Edge
as a fallback. Create an API key for the Volcengine speech service, then add these
Render environment variables:

```env
TTS_PROVIDER=auto
TTS_EDGE_FALLBACK=true
VOLC_TTS_API_KEY=...
VOLC_TTS_RESOURCE_ID=seed-tts-2.0
VOLC_TTS_FREE_CHAR_LIMIT=20000
```

When `VOLC_TTS_API_KEY` is present, `TTS_PROVIDER=auto` uses Volcengine first.
If the speech request fails, the server falls back to Edge only when
`TTS_EDGE_FALLBACK=true`. The active backend is exposed at `/api/tts/status`;
the existing API key used for chat is not a valid speech-service key.

The free Volcengine TTS 2.0 trial shown in the official billing document is
20,000 characters for half a year. VELA persists the character count in
`service_state` and stops calling Volc after that budget is consumed, so it does
not silently roll into paid usage. Set `VOLC_TTS_FREE_CHAR_LIMIT` to the exact
allowance shown in your speech console if it differs.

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

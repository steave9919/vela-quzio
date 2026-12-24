# VELA

VELA is an original, mobile-first prototype for an AI companion product with connected-toy controls. It is an independent functional prototype, not a copy of LOVSAI's code, branding, visual assets, characters or copy.

## Run

```powershell
cd C:\Users\HJ\Documents\Codex\2026-12-16\w\outputs\vela
npm install
npm run dev
```

Open `http://127.0.0.1:5173`.

For a production-style local build:

```powershell
npm run build
npm start
```

Open `http://127.0.0.1:8787`.

## What works now

- 18+ age gate and local-first profile
- Email/password accounts with server-side HttpOnly sessions
- Google OAuth flow when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are configured
- Three-message guest allowance, then account sign-in is required
- Server-side conversation isolation by `user_id` / `guest_id`
- Three original companions with distinct voices and memory
- Responsive chat experience with suggestions and streaming-style typing state
- Scene launcher with four original scenarios
- Demo toy connection, intensity control, patterns, hard limit, consent state and emergency stop
- AI-to-toy directive parser with the hard limit enforced in the UI
- Memory room, subscription prototype, settings and local data reset
- Optional OpenAI-compatible model proxy

## Connect a real model

Create `.env` from `.env.example`:

```env
AI_API_KEY=your_key
AI_BASE_URL=https://ark.cn-beijing.volces.com/api/v3
AI_MODEL=deepseek-v4-1-flash-261214
AI_THINKING=disabled
```

The default chat model is DeepSeek V4.1 Flash through Volcengine Ark's
OpenAI-compatible endpoint. Any compatible provider can be used by overriding
`AI_BASE_URL` and `AI_MODEL`. Without an API key, VELA uses a deterministic
local demo-intelligence mode so the whole product remains testable offline.

## Real toy integration

The prototype intentionally uses a demo adapter. The production integration boundary should be:

1. **Lovense Remote / official developer API** for supported Lovense devices.
2. **Buttplug / Intiface** for broad multi-brand support through a local WebSocket bridge.
3. **The Handy or Kiiroo official APIs** where connection-key control is available.

Keep credentials and device transport in a local bridge or server. Do not put toy credentials in browser storage. The UI already enforces a maximum intensity, explicit session consent and an emergency stop.

## Safety and product constraints

- All companions are fictional adults.
- The prototype keeps the writing suggestive rather than graphic.
- AI can only issue allow-listed directives.
- A user-set ceiling cannot be exceeded.
- `Stop` immediately zeroes intensity and clears the active pattern.
- Account sessions and conversations are stored server-side in SQLite. Browser storage is limited to UI preferences and the 18+ acknowledgement.

## Brand note

The product name, companion names, scenarios and interface are original. Stock portraits are used only as prototype placeholders. Replace them with licensed original character art before launch.

See [DEPLOYMENT.md](./DEPLOYMENT.md) for domain, Docker, Google OAuth and production storage setup.

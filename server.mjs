services:
  - type: web
    name: vela-quzio
    runtime: node
    plan: free
    region: singapore
    buildCommand: npm ci && npm run build
    startCommand: node server.mjs
    healthCheckPath: /api/health
    autoDeploy: true
    envVars:
      - key: NODE_VERSION
        value: 22.22.2
      - key: NODE_ENV
        value: production
      - key: HOST
        value: 0.0.0.0
      - key: BASE_URL
        value: https://vela.quziostore.com
      - key: COOKIE_SECURE
        value: "true"
      - key: GUEST_MESSAGE_LIMIT
        value: "3"
      - key: AI_API_KEY
        sync: false
      - key: AI_BASE_URL
        value: https://ark.cn-beijing.volces.com/api/v3
      - key: AI_MODEL
        value: deepseek-v4-1-flash-261214
      - key: AI_THINKING
        value: disabled
      - key: AI_TEMPERATURE
        value: "0.82"
      - key: AI_MAX_TOKENS
        value: "480"
      - key: DATABASE_URL
        sync: false
      - key: GOOGLE_CLIENT_ID
        sync: false
      - key: GOOGLE_CLIENT_SECRET
        sync: false

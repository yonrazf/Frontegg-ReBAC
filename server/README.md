# Entitlements-2

Express server with TypeScript and Frontegg ReBAC (SpiceDB).

## Setup

1. Copy env and set credentials from the [ReBAC engine setup guide](https://developers.frontegg.com/ciam/guides/authorization/entitlements/agent/setup):

   ```bash
   npm install
   cp .env.example .env
   ```

   - `FRONTEGG_CLIENT_ID` / `FRONTEGG_CLIENT_SECRET` — Portal → Keys & domains (used by `spicedb-sync`)
   - `ENGINE_TOKEN` — same value as `SPICEDB_GRPC_PRESHARED_KEY` (default `spicedb` for local Docker)

2. Start the ReBAC engine stack:

   ```bash
   docker compose up -d
   docker compose ps
   ```

   SpiceDB gRPC is available at `localhost:50051`. The sync job pulls schema and relations from Frontegg about every 60 seconds.

3. Run the API:

   ```bash
   npm run dev
   ```

## SDK

The server uses [`@frontegg/e10s-client`](https://developers.frontegg.com/ciam/sdks/backend/node/entitlements) against local SpiceDB:

```typescript
EntitlementsClientFactory.create({
  engineEndpoint: 'localhost:50051',
  engineToken: process.env.ENGINE_TOKEN, // SpiceDB preshared key
});
```

## API

- `GET /api/health` — health check
- Document routes under `/api/documents` (require auth)

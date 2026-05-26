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
4. Run the setup endpoint (creates entity types, relations, and actions in Frontegg):
  ```bash
   npm run setup
  ```
  Or manually with curl:
  ```bash
   curl -X POST http://localhost:3000/api/setup/entities -H 'Content-Type: application/json'
  ```

## SDK

The server uses `[@frontegg/e10s-client](https://developers.frontegg.com/ciam/sdks/backend/node/entitlements)` against local SpiceDB:

```typescript
EntitlementsClientFactory.create({
  engineEndpoint: 'localhost:50051',
  engineToken: process.env.ENGINE_TOKEN, // SpiceDB preshared key
});
```

## Relation cache

The entitlements engine (SpiceDB) syncs from Frontegg roughly once per minute. This means newly assigned relations aren't queryable right away, causing short-lived 403s after creating or sharing a resource.

To bridge this gap, `relation-cache.ts` keeps an in-memory cache of recent `assignRelations` calls with a 60-second TTL. Permission checks in `entitlements.ts` consult the cache first — if a matching relation exists locally, access is granted immediately without waiting for the engine to catch up. Entries auto-expire once the sync window has passed, and `unassignRelations` evicts entries immediately to avoid stale grants.

__Current gap: The cache doesn't account for hierarchal entitlements, so a shared folder will not propagate document assignments until the relations are synced__


## API

- `GET /api/health` — health check
- `POST /api/setup/entities` - quick setup, creating all necessary entities, relations and actions in Frontegg.
- Document routes under `/api/documents` (require auth)
- Folder routes under `/api/folders` (require auth)


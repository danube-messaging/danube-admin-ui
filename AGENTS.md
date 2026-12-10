# AGENTS.md — `danube-admin-ui`

Guidance for coding agents working on the Danube Admin web console.

## Repository Structure

- `src/lib/api.ts` — `GATEWAY_BASE_URL` (`VITE_GATEWAY_BASE_URL`), `fetcher`, `postJson`, Bearer token helpers (`localStorage["danube_admin_token"]`), and backend `{"error": "..."}` extraction.
- `src/app/` — `routes.tsx`, `theme.ts`, `ThemeModeProvider.tsx`, `RefreshContext.tsx`, `queryClient.ts`.
- `src/components/layout/` — `AppLayout.tsx`, `TopBar.tsx` (health pill, auto-refresh selector, Bearer token modal, theme toggle), `SideNav.tsx` (single `NAV_ITEMS` array).
- `src/components/cluster/` — `ClusterTopology.tsx` (interactive Raft & broker diagram), `BrokerCard.tsx` (status-colored border, live msg/s & I/O rate, clients, actions).
- `src/features/` — TanStack Query hooks matching `danube/danube-admin/src/server/ui/*`:
  - `health/api.ts` (`GET /ui/v1/health`)
  - `cluster/api.ts`, `balanceApi.ts`, `raftApi.ts`, `securityApi.ts`
  - `broker/api.ts` (`GET /ui/v1/brokers/{id}`, `/series`, `/logs`)
  - `topics/api.ts`, `TopicsActions.tsx` (`schema_subject` + `intent`)
  - `topic/api.ts`, `namespaces/api.ts`, `schemas/api.ts`
- `src/pages/` — `ClusterPage.tsx`, `BrokerPage.tsx`, `TopicListPage.tsx`, `TopicPage.tsx`, `NamespacesPage.tsx`, `SchemasPage.tsx`, `SchemaDetailPage.tsx`, `SecurityPage.tsx`.
- `docker/` — `docker-compose.yml` + `prometheus.yml` running `ghcr.io/danube-messaging/danube:latest` (3-node cluster + `danube console`).

## Backend Contract Notes

- Paired backend lives in `../danube/danube-admin/src/server/ui/`.
- Always route HTTP calls through `fetcher` / `postJson` in `src/lib/api.ts` so `VITE_GATEWAY_BASE_URL`, `Authorization: Bearer ...`, and error parsing work consistently.
- When `danube console` runs without Prometheus, `/ui/v1/cluster`, `/ui/v1/brokers/{id}`, `/series`, `/topics/{topic}`, and `/topics/{topic}/series` automatically fall back to broker gRPC `GetMetricsSnapshot`.

## Verification Commands

```bash
pnpm run lint
pnpm run build
```


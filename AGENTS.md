# AGENTS.md — `danube-admin-ui`

Guidance for coding agents working on the Danube Admin web console.

## Repository Structure

- `src/lib/api.ts` — `GATEWAY_BASE_URL` (`VITE_GATEWAY_BASE_URL`), `fetcher`, `postJson`, Bearer token helpers (`localStorage["danube_admin_token"]`), and backend `{"error": "..."}` extraction.
- `src/app/` — `routes.tsx`, `theme.ts`, `ThemeModeProvider.tsx`, `RefreshContext.tsx` (auto-refresh interval + temporary `boostPolling()` after actions), `queryClient.ts`.
- `src/components/common/` — `PageHeader.tsx`, `BrokerIdBadge.tsx` (shortened 19-digit IDs + full-ID tooltip + copy), `EmptyState.tsx`, `LiveIndicator.tsx`, `SkeletonLoader.tsx`, `ToastContext.tsx`, `format.ts`.
- `src/components/layout/` — `AppLayout.tsx`, `TopBar.tsx` (Quick Jump trigger, syncing badge, health pill, auto-refresh selector, Bearer token modal, theme toggle), `QuickJumpDialog.tsx` (`Ctrl+K` / `Cmd+K` jump dialog), `SideNav.tsx` (single `NAV_ITEMS` array).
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
npm run lint
npm run build
```

## Previewing Locally

Run the local broker, updated `danube console` gateway, and Vite dev server together:

```bash
# Terminal 1: local Danube single-node broker (built from ../danube)
/home/danr/danube_stream/danube/target/debug/danube up cluster --single-node --data-dir /tmp/danube-preview --listen 127.0.0.1:6650 --metrics-listen 127.0.0.1:9040

# Terminal 2: updated danube console HTTP gateway (auto-falls back to broker gRPC when Prometheus is absent)
/home/danr/danube_stream/danube/target/debug/danube console --listen 127.0.0.1:8080 --endpoint http://127.0.0.1:6650 --cors-allow-origin http://localhost:5173

# Terminal 3: UI dev server (http://localhost:5173)
cd /home/danr/danube_stream/danube-admin-ui && npm run dev -- --host 0.0.0.0 --port 5173
```

Optionally seed topics, schemas, subscriptions, and live message traffic using `../loadtest_danube`:

```bash
cd /home/danr/danube_stream/loadtest_danube
go run ./cmd/loadtest run --config scenarios/06_schema_enforced.yaml --duration 10s --warmup 2s --drain 2s
go run ./cmd/loadtest run --config scenarios/02_reliable_wal.yaml --duration 10s --warmup 2s --drain 2s
go run ./cmd/loadtest run --config scenarios/03_fanout.yaml --duration 20m --warmup 1s --drain 2s
```


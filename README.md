# Danube Admin UI

Web console for visualizing and operating [Danube Messaging](https://github.com/danube-messaging/danube) clusters, built with React 19, TypeScript, Material UI v7, MUI X Charts / DataGrid, and TanStack Query.

## Architecture

`danube-admin-ui` communicates over HTTP REST with `danube console` (from `danube/danube-admin/src/server`):

- **gRPC Control Plane**: Connects to the Danube broker cluster (`BrokerAdmin`, `ClusterAdmin`, `NamespaceAdmin`, `TopicAdmin`, `SchemaRegistry`, `SecurityAdmin`).
- **Telemetry**: Queries Prometheus when configured and automatically falls back to direct broker `GetMetricsSnapshot` gRPC ring buffers when Prometheus is absent.
- **Broker Logs**: Streams in-memory ring-buffer logs via `GetBrokerLogs` directly on `/brokers/:id`.

## Key Views

- **Cluster (`/cluster`)**: Live KPI cards, interactive Raft & Broker topology map, per-broker status/throughput/client cards, load distribution chart, and dry-run/live cluster rebalancing.
- **Broker Detail (`/brokers/:id`)**: Metrics time-series charts (`15m` / `1h` / `6h`), owned topics table, broker activate/unload actions, and filterable live broker logs.
- **Topics (`/topics`, `/topics/:topic`)**: Cluster-wide topic inventory, topic creation with Schema Registry subject attachment and StreamIntent, delivery/latency/WAL telemetry, and subscription failure policies.
- **Namespaces (`/namespaces`)**, **Schema Registry (`/schemas`, `/schemas/:subject`)**, and **Security & RBAC (`/security`)**.

## Local Development

```bash
pnpm install
pnpm run lint
pnpm run build
pnpm run dev
```

Configure optional gateway URL via `.env`:

```env
VITE_GATEWAY_BASE_URL=http://localhost:8080
```

Or run the full 3-node cluster + console + UI via Docker Compose:

```bash
cd docker && docker compose up -d --build
```

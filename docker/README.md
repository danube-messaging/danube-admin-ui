# Local Development with Docker Compose

This directory spins up a 3-node Danube `v0.19+` cluster (`ghcr.io/danube-messaging/danube:latest`), Prometheus, the unified `danube console` gateway (`:8080`), and your local `danube-admin-ui` Vite dev server (`:5173`) with hot reload.

## Running the Stack

```bash
cd docker
docker compose up -d --build
```

- **Admin UI**: http://localhost:5173
- **Console HTTP API**: http://localhost:8080
- **Prometheus**: http://localhost:9090

## Stopping the Stack

```bash
cd docker
docker compose down -v
```

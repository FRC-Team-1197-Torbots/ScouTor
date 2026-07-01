# Architecture Overview

ScouTor is a three-tier web application designed for event-local deployment.

```
Scouts (phones/tablets)
        │  WiFi
        ▼
  React SPA (Vite)
        │  HTTP/REST
        ▼
  FastAPI Backend
        │  SQLAlchemy
        ▼
  SQLite (per-event)
```

The entire stack runs on a single machine — a laptop or Raspberry Pi acts as the server and WiFi hotspot. No cloud dependency during competition.

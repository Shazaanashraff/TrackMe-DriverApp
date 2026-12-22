# Driver App Progress

> **Historical:** a progress log of the 2026 restructure phases, kept for the record; it may not match the code. What each change did is in [`../CHANGES.md`](../CHANGES.md).

> Tracks **driver-app** work only. The backlog lives in `todos/todo-list.md`; what each session
> shipped is in [CHANGES.md](../CHANGES.md). Backend tasks live in `backend/docs/`, not here.

## Restructure phases (todos/todo-list.md)
| Phase | Theme | Status (2026-12-22) |
|---|---|---|
| 0 | Foundation (TS, jest, eslint, aliases, errors, maestro, env/gitignore, helpers) | done |
| 1 | Data layer + tracking (provider, transport, hooks, socket, session, broadcast) | done |
| 2 | UI restructure + error/tracking UX | done, except 028 (log hygiene: one ungated log left) |
| 4 | Unit tests | mostly covered by tests written with later features; rows still open |
| 5 | Integration (REST + socket contract) | `__integration__/` covers auth, vehicle, routes, tracking, shift lifecycle, offline scan; rows still open |
| 6 | E2E (Maestro) | only `smoke`, `qr-scan`, `on-board-roster` flows exist |
| 7 | Optimisation + UX | background tracking, offline GPS buffer, skeletons, GO/END UX shipped; rows still open |
| 8 | QR attendance | done |

Todos whose target code was removed (earnings, trip history, vehicle registration, v1 route
management) were retired on 2026-12-22 — see the Retired table in `todos/todo-list.md`.

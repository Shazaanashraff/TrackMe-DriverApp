# OFFLINE / BACKEND STATUS — Driver App

Health polling, the offline gate, and how tracking behaves when the backend is unreachable.

**Status:** `PLANNED (doc)` — the code is shipped; **this document is not yet written**.
Do not read its absence as "no such feature". Read the source below, then fill this file in from
[`../guides/_MODULE_TEMPLATE.md`](../processes/templates/MODULE_TEMPLATE.md) as part of your next change
here — that is the change protocol, not optional extra work.

## Source of truth until this doc exists

`src/services/backendStatus.js`, `src/context/NetworkStatusContext.js`, `src/components/ui/OfflineBanner.tsx`,
`src/components/ui/OfflineActionNote.tsx`, `src/services/locationDispatch.ts` (offline GPS buffer)

> There is no full-screen offline page any more (`OfflineScreen` was deleted 2026-08). Going
> offline shows `OfflineBanner` and disables actions that need the server; the navigators stay
> mounted.

## What this doc must cover

Template section order: Purpose · Key files (one job each) · Data flow · Contracts (API/socket/
storage) · **Not visible in the frontend** · Gotchas · Tests · Change protocol.

Pay particular attention to:
- the **backend contract** it depends on — verify real endpoint paths against `backend/src`
  rather than inferring them, and link the matching `backend/docs/modules/*.md`;
- **what happens to queued GPS fixes while offline** — the reliability question that matters most here.

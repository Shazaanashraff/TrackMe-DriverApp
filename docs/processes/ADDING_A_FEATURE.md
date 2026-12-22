# Adding a feature — driver-app

The one loop for shipping a feature or a behaviour change in this app. It exists so that
**every feature lands with a doc, tests, and a change-log entry** — the three things that
otherwise rot. If you skip a step, the pre-push check will remind you.

> Prerequisite reading: [`../overview/ARCHITECTURE.md`](../overview/ARCHITECTURE.md) (layering + TS policy),
> [`../overview/DATA_LAYER.md`](../overview/DATA_LAYER.md) (how data flows), and the
> [module doc](../modules) for the area you're touching.

---

## 0. Orient (before writing code)

- Find the module. Use [`CLAUDE.md`](../../CLAUDE.md) → "Where to look". If your feature is a
  **new** module, copy [`templates/MODULE_TEMPLATE.md`](templates/MODULE_TEMPLATE.md) → `docs/modules/<NAME>.md`
  now and fill in §1–4 as your design sketch.
- Read the module doc's **Contracts** and **Change protocol** sections.
- Run that module's tests **green as a baseline** so you know what you break:
  `npm test` (unit + integration) and, if relevant, `npm run test:e2e:dry`.

## 1. Build in the standard direction

Always **screen → hook → api fn → transport**, never the other way, and never add a second
fetch wrapper:

| Layer | Where | Rule |
|---|---|---|
| Screen | `src/screens/*` | Thin: validation + navigation only. No fetch logic. |
| Feature UI | `src/features/<domain>/*` | Presentational + local interaction. |
| Hook | `src/hooks/<domain>/*` | TanStack Query. Own the query key (`qk.*`), cache policy, invalidations. Gate with `enabled: !!token` when it needs auth. |
| API fn | `src/services/api/*.ts` | One thin function per endpoint, exported through `api/index.ts`. Protected endpoints take `token` and use `authHeaders(token)`; hooks call them through `AuthContext.authenticatedRequest` (401 → refresh → retry) or with `useAuth().token`. Public endpoints send no auth header. |
| Transport | `src/services/api/transport.ts` | `requestJson`: timeout, size guard, error normalization. Don't touch unless you're changing that (and read [`../modules/AUTH.md`](../modules/AUTH.md) before changing auth/refresh in `AuthContext`). |
| Realtime | `src/services/socket.ts` | Location broadcast + duty events (read [`../modules/LOCATION_TRACKING.md`](../modules/LOCATION_TRACKING.md) first). Rider messaging has its own bridge in `features/communications/`. |

- Reuse `components/ui/*` primitives; don't reinvent inputs/buttons/rows.
- Respect [`../overview/ERROR_HANDLING.md`](../overview/ERROR_HANDLING.md): loading / empty / error / offline are
  the four states every data screen must handle.

## 2. Test every changed behaviour

A change with no test is not done. Follow [`ADDING_A_TEST.md`](../testing/ADDING_A_TEST.md):
- **Unit** for new/changed helpers, hooks, components.
- **Integration** for any api/socket contract (URL, method, payload, status handling).
- **E2E (Maestro)** for a new or changed user journey.
- Add the traceability row in [`../testing/TESTING_GUIDE.md`](../testing/TESTING_GUIDE.md).

## 3. Update the docs (auto-update discipline)

- Update the **module doc** (`docs/modules/<NAME>.md`): key files, contracts, gotchas, tests,
  and the **Status** line.
- If you changed a cross-cutting assumption, update the relevant
  `overview/` doc (ARCHITECTURE / DATA_LAYER / ERROR_HANDLING) too — [`DOCS_RULES.md`](DOCS_RULES.md)
  lists exactly what triggers which update.
- If you added a **new module**, add its row to [`CLAUDE.md`](../../CLAUDE.md) "Where to look",
  to the [`docs/README.md`](../README.md) map, and to the `MODULES` map in
  [`scripts/check-docs.mjs`](../../scripts/check-docs.mjs).

## 4. Green gate + log + push

```bash
npm run lint
npm run typecheck
npm test
npm run test:e2e:dry     # or run the affected Maestro flow
```
- Append a [`../CHANGES.md`](../CHANGES.md) entry (template at the top of that file).
- Push. The pre-push check ([`../../scripts/check-docs.mjs`](../../scripts/check-docs.mjs))
  warns if `src/` changed without a `CHANGES.md` entry or a touched module's doc.

---

### Definition of done
- [ ] Feature works, built screen→hook→api fn→transport, no second fetch wrapper.
- [ ] Four UI states handled (loading/empty/error/offline).
- [ ] Unit + integration + (E2E if a journey changed) tests added and green.
- [ ] `TESTING_GUIDE.md` row added/updated.
- [ ] Module doc updated (or created) incl. its Status line.
- [ ] `CHANGES.md` entry appended.

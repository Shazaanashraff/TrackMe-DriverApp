# COMMUNICATIONS — Pingo Driver App

**Status:** `SHIPPED` — the Riders tab (riders + today's absences), rider profile, the Home
quick-broadcast panel and absence strip, in-app popups, and push registration.

---

## 1. Purpose

Lets a driver tell their riders "On my way" or "Delay · 10 min" with two taps, see who is absent
today, acknowledge absence changes, and look up a rider's pickup and contact number. The hard
constraint: every broadcast is a **server preset** (the app composes no wording), and nothing is
ever sent without an explicit tap — saved drafts are retried only by the driver. No rider
picture or home address appears anywhere. Private rider–driver messaging was removed on
2026-09-10.

## 2. Key files (one job each)

| File | Responsibility |
|---|---|
| `src/features/communications/provider.js` | `CommunicationProvider` (mounted in `App.js` for the signed-in session): listens to `communication:event` + `connect`, coalesces reloads (`RELOAD_COALESCE_MS` 400 ms), `popupFor(event)` popups, notification permission (asked at most once per session), push-token registration. |
| `src/features/communications/transport.js` | `useCommunicationTransport` — `requestJson` through `authenticatedRequest`, returns `result.data`. |
| `src/features/communications/hooks.js` | `useCommunicationQuery(path)` (`['communications', accountId, path]`), `useSetCommunicationData`, `useExplicitSend` (AsyncStorage draft, stable request id, explicit submit only). |
| `src/features/communications/BroadcastPanel.js` | Home panel: preset grid, review sheet, delivery progress, retry failed recipients, absence strip + "Absences · N" pill. |
| `src/features/communications/RidersScreen.js` | Riders tab: segmented Riders / Absences, only the visible segment mounted, follows `params.openedAt`. |
| `src/features/communications/RiderDirectory.js` | Rider list with search. |
| `src/features/communications/screens.js` | `AbsencesScreen` (today's `ABSENT` riders) and `emptyListMessage`. |
| `src/features/communications/RiderProfileScreen.js` | Pushed rider profile: name, grade, rider code, one contact number. |
| `src/features/communications/components.js` | `RiderRow`, `Segmented`, `Sheet`, `SendPreview`, `QuickActionGrid`, `CancellationStrip`, `Page`, `Action`. |
| `src/features/communications/state.js` | Pure helpers: `colomboToday`, `announcementDraft`, `deliverySummary`, `gradeLine`, `toDisplayDate`, `newRequestId`. |
| Backend | [`TrackMe-backend COMMUNICATIONS.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/COMMUNICATIONS.md) |

## 3. Data flow

```
BroadcastPanel → useCommunicationQuery('/conversations/presets') → preset grid
  tap preset → announcementDraft → review sheet → Send → useExplicitSend.submit
    → POST /api/driver/announcements (stable requestId) → "Sent" → background reload
socket communication:event / reconnect / foreground / push
  → CommunicationProvider → one coalesced invalidate of ['communications', accountId] → popupFor(event)
RidersScreen → RiderDirectory (GET /api/driver/riders) | AbsencesScreen (GET /api/driver/absences?date=<Colombo today>)
Home strip Okay → POST /api/absences/:id/acknowledge { expectedRevision }
```

## 4. Contracts (API / socket / storage)

| Kind | Name | Shape / notes |
|---|---|---|
| REST | `GET /api/conversations/presets` | `{ presets: [...] }` — the only source of broadcast wording. |
| REST | `POST /api/driver/announcements`, `GET /api/driver/announcements/:id`, `POST /api/driver/announcements/:id/retry` | Send a preset to an audience; delivery progress; retry failed recipients only. |
| REST | `GET /api/driver/riders`, `GET /api/driver/riders/:riderId` | Rider list / profile. 404 = no longer enrolled with this driver. |
| REST | `GET /api/driver/absences?date=YYYY-MM-DD` | Today's absence changes (Colombo date). |
| REST | `POST /api/absences/:id/acknowledge` | `{ expectedRevision }`; acknowledges one revision. |
| REST | `POST` / `DELETE /api/notifications/device-token` | Register / retire the Expo push token. |
| Socket | `communication:event` (in) | One per absence transition or broadcast copy, to `driver:<id>`. |
| Storage | AsyncStorage `communication-draft:<accountId>:<name>`, `last-announcement:<accountId>`, `communication-push-token` | Saved draft, last broadcast for progress, registered push token (cleared on logout). |
| Storage | query cache `communications` prefix | Persisted. |

## 5. Not visible in the frontend

- Push needs `EXPO_PUBLIC_EAS_PROJECT_ID`, EAS push credentials and `GOOGLE_SERVICES_FILE`; Expo
  Go cannot validate remote push — use a development build on a physical device.
- The backend still keeps rider avatars and `GET /api/driver/riders/:riderId/avatar`; the app
  does not use them.
- Grade is shown only for SCHOOL riders.

## 6. Known gotchas / regressions

- `features/communications/` owns its own transport and realtime bridge and imports services
  directly — a known exception to the layering rules ([ARCHITECTURE.md](../overview/ARCHITECTURE.md)).
- Asking for notification permission on every foreground once looped Android's permission
  screen and used up the backend's rate limit; keep the ask-once rule.
- A 20-rider broadcast must reload once, not 20 times (coalescing).

## 7. Tests covering this module

| Layer | File | What it locks |
|---|---|---|
| Unit | `src/features/communications/__tests__/broadcast.test.js` | presets, two-step send, offline retry, request ids, absence strip, Absences pill |
| Unit | `src/features/communications/__tests__/riders.test.js` | Riders tab, Absences segment, rider profile, no picture/address, readability |
| Unit | `src/features/communications/__tests__/provider.events.test.js` | coalesced reloads, `popupFor`, popup placement |
| Unit | `src/features/communications/__tests__/provider.permission.test.js` | permission asked at most once |
| Unit | `src/features/communications/__tests__/hooks.send.test.js` | "Sent" without waiting for reloads |

Rows: communications rows under "Cross-cutting" and "Home / DutyHero" in
[`TESTING_GUIDE.md`](../testing/TESTING_GUIDE.md).

## 8. Change protocol

1. Run the tests above green first.
2. Never compose broadcast wording in the app; never send without an explicit tap.
3. Add tests for every changed behaviour; re-run `lint`, `typecheck`, `test`.
4. Update this doc, the `TESTING_GUIDE.md` rows and [`CHANGES.md`](../CHANGES.md). A payload or
   socket change also updates the backend COMMUNICATIONS doc.

---

## Behaviour detail

Driver Home keeps a Signal Ink quick-broadcast panel above bottom navigation in idle and active-trip states. The presets are whatever `GET /api/conversations/presets` returns, never a local list; today that is two, "On my way" and "Delay · 10 min". A driver mid-route taps rather than browses, so the grid stays short. Each preset opens a review sheet containing exact server wording, Colombo date, audience, and recipient count; Send is the second action. Audience selection exposes selected riders.

The driver app no longer composes message wording itself. Every broadcast it sends is a server preset chosen from the grid, so the review sheet shows the same sentence the server will deliver. Custom announcements, open-ended delays, future service-unavailability notices, and linked corrections were removed along with the More updates screen (2026-09-10).

Failed/offline drafts persist in AsyncStorage and are sent only after an explicit retry. Stable request IDs prevent duplicate messages after lost responses. Broadcast progress persists near the panel, and retry submits failed recipients only. The Home absence strip (`CancellationStrip`, kept under its old name) asks about one pending change at a time, a fresh absence ("<rider> will be absent today.") as much as a cancellation ("<rider> is coming today · absence cancelled."), with a single **Okay** that acknowledges that exact revision (2026-09-12; there is no "View changes" any more). A fresh absence is yellow (`warning.bg`) and a cancellation green (`success.bg`), so the two read apart before the line is read (2026-10-19). It leaves the strip as soon as the server confirms the acknowledgment (the cached `changes` row is dropped, `useSetCommunicationData` in `hooks.js`), and the next pending change, if any, takes its place; the background reload agrees. The rider's account then receives the server's "Driver acknowledged that …" notice.

Private rider-driver messaging was removed on 2026-09-10, and the Messages tab with it. Riders had had no way to send anything since user-app dropped its own conversation screens, so the driver's inbox could only ever receive broadcast copies and system absence notices, both of which the server still writes, and neither of which needed a screen. `Conversation`, `RiderAudience` and the pushed `Absences` routes are gone; the deep link that opened a conversation from a push is gone with them. The in-app popup is described below.

The freed tab is **Riders**, a segmented screen: *Riders* lists who the driver currently carries, *Absences* lists who is away today. Only the visible segment is mounted, so the hidden one is not fetched. The Home panel's "Absences · N" pill deep-links into the Absences segment every time: it sends `params.openedAt = Date.now()` along with `tab: "absences"`, and `RidersScreen` adopts the requested segment whenever `openedAt` changes, because the tab stays mounted after its first visit and used to read the params only once.

The riders list is a row per rider — name, then grade, organization and pickup label — and opens a rider's profile: name, grade, rider code and one contact number. **No rider picture appears anywhere in the driver app** (2026-09-11): a driver scans for a name and a pickup, not a face, so `RiderAvatar` and the `riderAvatarCache` were removed. The roster's `hasAvatar`/`avatarVersion` and `GET /api/driver/riders/:riderId/avatar` still exist on the backend and are simply unused here. **No home address appears anywhere**; a driver sees the pickup label only, and the server never sends more. Grade is shown only for a SCHOOL rider, since that is the only category signup asks (`gradeLine` in `state.js` prefixes a bare number, so "7", "Grade 7" and "Year 10" all read naturally).

The Absences segment (2026-09-11) is a read-only `Today · DD/MM/YYYY` caption (riders can only report the current day, so the driver never picks a date), a search box, and one plain row per rider whose status is `ABSENT` today — the same `RiderRow` as the riders list, with organization · pickup label beneath the name, tapping through to the rider's profile. Cancelled and retired notices are not listed; absences and cancellations are acknowledged from the Home strip, not here. Neither segment has a summary count, an Updated/Refresh row or a timer: communications lists load when opened and reload only when `CommunicationProvider` invalidates them — on a `communication:event` from the socket (the backend emits one to `driver:<id>` for every absence transition), on socket reconnect, on app foreground, and on a push notification. QR boarding remains independent and surfaces a planned-absence discrepancy after a valid scan.

Popups and reloads (2026-10-19). A broadcast comes back to its driver as one `communication:event` per rider's copy, and each one used to reload every communications list (cancelling the reload before it while the server still ran it) and pop "New message or absence change". Now:

- Events inside `RELOAD_COALESCE_MS` (400 ms) share one reload of `['communications', accountId]`, so a 20-rider broadcast reloads once, not 20 times. Reconnect and foreground go through the same window.
- `popupFor(event)` (`provider.js`) decides the popup. There is none for a read receipt, a copy of the driver's own broadcast (`sender === 'driver'`) or the driver's own acknowledgment (`absenceStatus === 'ACKNOWLEDGED'`). Otherwise the title says what happened ("Absence reported", "Absence cancelled", "Absence notice retired", "Rider update" for a rider leaving or coming back because of an account deletion (eventId `account-deleted:` / `account-restored:`, since 2026-10-25), else "New message") and the body is the event's `text`, for example "Amal will be absent on 2026-10-19.". A push received in the foreground goes through the same rule and the same event-id dedup.
- The popup sits 8 points below the status bar (`SafeAreaInsetsContext` top inset), closes after 5 s, and a tap on an absence popup opens Riders, Absences with the same params as the Home pill; any other popup just closes.
- `useExplicitSend.submit` shows "Sent" as soon as the server accepts. The list reloads run in the background; waiting for them used to keep "On my way" on "Sending…" for seconds.

Riders tab look (2026-10-19): both search boxes are `FormInput` with a `search-outline` icon and `placeholderTextColor` set to `text.secondary` (Android's default hint came out near-white on the pale field). The segment labels use `text.secondary` unselected and `primary[600]` selected (the old `text.muted` read at about 2:1). `RiderRow` is a white card with a hairline border like the Home vehicle card: a light-blue tile with a person icon (never a picture or initials), the name, the line beneath, and a chevron. Absence rows add an "Absent today" warn `StatusPill`. Loading, offline, empty and search-miss messages keep their wording and sit inside `EmptyState`.

Communication screens distinguish loading, offline-without-cache, load failures, search misses, and true empty results. The root Riders tab has no misleading Back action, while the pushed rider profile retains one. A rider whose enrollment has ended answers 404 and reads as "no longer enrolled with you" — the server deliberately does not distinguish that from a rider id that never existed. All pages protect the bottom safe area, long rider/driver names wrap, confirmation sheets scroll internally, and actions keep a 56-point minimum target. The Home quick-broadcast panel is bounded to roughly 55–58% of the viewport and scrolls independently so every preset and review action remains reachable on a 360×800 screen and with enlarged text.

The authenticated `CommunicationProvider` owns Socket.IO and push registration for the full signed-in session. Configure `EXPO_PUBLIC_EAS_PROJECT_ID`, EAS push credentials, and `GOOGLE_SERVICES_FILE` for Android development/production builds. Expo Go cannot validate remote push delivery; use a configured development build and a physical device.

Notification permission is read first and asked for at most once per session (2026-10-19, the driver-side port of user-app `e2d3690`). `CommunicationProvider` calls `getPermissionsAsync()`, and calls `requestPermissionsAsync()` only when the permission is not granted, `canAskAgain` is not false, and it has not asked yet this session. It used to ask on launch, every minute and on every return to the foreground. Expo passes every request to Android even when the permission is granted, Android briefly showed its permission screen, the app paused and came back, and the loop repeated. Each return also reloaded the dashboard lists, so the driver's taps were swallowed and the phones used up the backend's per-address rate limit (429 on "On my way" and on absence requests).

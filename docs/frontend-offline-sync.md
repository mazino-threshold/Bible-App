# Frontend spec: offline ticking + fast loading

Backend branch: `offline-checkins` (not yet deployed). Regenerate the typed client from the OpenAPI spec once it's live.

## 1. New backend endpoints

### `PUT /check-ins/{date}` — set a day's tick (the offline queue uses this)
- Body: `{ "checkedIn": true | false }`. Sets a state, not a toggle, so resending is harmless.
- `date` = the Nigeria date (YYYY-MM-DD) **when the user tapped**, not when it's sent.
- Accepted: today, or yesterday until midnight tonight (Nigeria time).
- Responses:
  - `200` `{ date, checkedIn, streak }` (streak is as of today)
  - `400` bad date/body, future day, Sunday, no reading that day
  - `401` signed out
  - `409` day locked (grace window passed)
- `POST/DELETE /check-ins/today` still work, but new code should use the PUT.

### `GET /passages/week` — whole week's Bible text for offline reading
- `{ weekStart, passages: DayPassage[], unavailable: [{ date, passage, error }] }`
- Mon–Sat: current week. Sunday: the coming week.
- `DayPassage` has the same shape as `/passages/today`'s `passage` (chapters HTML + version + copyright: still use bible.css and always show the copyright).

Responses are now gzipped and JSON responses carry an `ETag`.

## 2. Offline tick queue (WhatsApp style)

**Working out the date on the phone.** The server is the source of truth for "today". The phone works out the Nigeria date as `Intl` with `timeZone: 'Africa/Lagos'` (UTC+1, no DST). The phone's local time zone must not decide it. Better still, base it on the last `week.today` from `GET /check-ins/week`.

**Tapping the box (after the existing confirm modal):**
1. Update the cached week at once: status `read`/`pending`, and recompute `daysRead`.
2. Write to the queue, keyed by date: `queue[date] = { checkedIn, tappedAt }`. A later tap for the same date **overwrites** the entry, so tick then untick while offline collapses to one final state.
3. Show a 🕓 "waiting to send" mark next to the tick. Change it to ✓ once the server accepts it.

**Saving the queue:** AsyncStorage (or MMKV), so it survives the app being closed.

**Sending (flush):** triggered by:
- the app starting
- the app coming to the foreground (`AppState`)
- the network coming back (`@react-native-community/netinfo`)
- straight after a tap

Steps:
- Send one `PUT /check-ins/{date}` per entry, oldest first, one flush at a time (use a lock).
- `200`: remove the entry and update the streak from the response.
- `400` / `409`: remove the entry (it can never succeed). Refetch the week so the UI matches the server, and show a gentle toast, e.g. "Couldn't save Monday's tick: the day is locked".
- `401`: keep the queue, send the user to sign-in, and flush after they sign in.
- Network error, timeout or `5xx`: keep the entry. Retry with growing delays (2s, 5s, 15s, 30s, then 60s max) and on the next trigger.
- Use a request timeout of about 15s so a dead connection doesn't hang the flush.

**Keeping the UI honest:**
- When `GET /check-ins/week` returns, lay the pending queue entries over it before rendering. Otherwise a background refresh would wipe an unsent tick.
- `canToggle` from the server is still only true for today. Don't let users tick yesterday by hand; the grace window is only there for the queue.
- Edge case: the user ticks at 23:59 and the server's day has already rolled over. The queued date is still yesterday, which the server accepts. Fine.

**Reminders:** the server only knows about a tick once it arrives, so an offline user may still get the 9 PM reminder. That's acceptable.

## 3. Show saved data first, refresh in the background

- Use TanStack Query with a persisted cache (`@tanstack/react-query-persist-client` + an AsyncStorage persister), or the equivalent.
- Persist these queries: my week, streak, community links, profile, schedule, week passages.
- `staleTime` of a few minutes: screens render from the cache at once and refresh quietly.
- Show a small "Offline · showing saved data" banner when NetInfo says offline. Don't show blocking spinners when cached data exists.
- Drop persisted data for a different user on sign-out and on account switch.

## 4. Download the week's passages

- Call `GET /passages/week` on app start, on foreground, and when the network comes back. Skip it if the saved copy's `weekStart` already matches the current week and has no `unavailable` days.
- Store it keyed by `weekStart`, and delete older weeks.
- The reading screen uses the saved passage for today's date first. It falls back to `GET /passages/today` if today is missing (e.g. listed in `unavailable`, or the admin changed the reading). If the admin edits a reading mid-week, the next week refresh picks up the new text, because the server refetches whenever the passage text changes.
- On Sunday the endpoint returns next week, so it can download ahead on Sunday evening, ready for Monday morning.

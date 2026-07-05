# State Management

> How state is managed in this project.

---

## Overview

Use React local state for the current frontend. Do not introduce a global state
library until multiple unrelated component trees need to share mutable state.
The app currently keeps the v4 hackathon world snapshot, view mode, phone flow
phase, tracked idea, admin controls, and submit form state in `App.tsx`.

---

## State Categories

- Local UI state: `useState` in the owning component.
- Derived state: `useMemo` only when grouping/filtering data for render.
- Persistent view preference: `localStorage` key `echolog_view`; valid public
  values are `phone`, `screen`, and `card`. Do not persist `admin` as an
  audience-selectable view.
- URL state: `#/screen` selects the booth screen; `/admin` or `#/admin` selects
  the operator-only admin panel. Phone and certificate views are selected
  through local state plus `echolog_view`.
- Server state: default to the v4 backend APIs and map responses into the UI
  view model through `src/api/hackathon.ts`.
- Mock server state: `MockStoryState` from `src/mock/story.ts` is a local
  fallback for offline preview only, not the production data source.

---

## When to Use Global State

Promote state only when prop drilling or duplicated fetch/polling logic becomes
the bigger problem. Until then, prefer typed helper functions over a store.

---

## Server State

The v4 backend is the production server-state source:

- Phone submission uses `POST /api/idea`.
- Phone tracking polls `GET /api/idea/:id`.
- User-facing project tracking links point to the backend-owned `GET /idea/:id`
  page and should be generated through `trackingUrlForIdea()` instead of
  manually concatenating strings.
- Booth screen polls `GET /api/world?after=<eventId>`.
- Admin controls use `GET /api/admin`, `POST /api/admin`,
  `POST /api/admin/reset`, `GET /api/admin/print`,
  `POST /api/admin/print`, and `POST /api/host`. The admin panel must not be
  exposed in the public mode switch; link operators directly to `/admin`.
- The frontend adapter maps backend `edition`, `agents`, `projects`, and
  `events` into the local screen/book view model.
- H5 and screen polling should pause while `document.hidden`.
- If `GET /api/world` fails after the app is loaded, keep the last live
  snapshot in place. Do not call `tickMockWorld()` from production polling
  code, because that makes the booth screen appear to update while disconnected
  from the backend.
- Business rejections from `POST /api/idea` are rendered as group/committee
  copy and should not use generic technical error copy.
- If the API is unavailable in local preview, the UI may fall back to
  `src/mock/story.ts`; production must not rely on mock-only state.

---

## Common Mistakes

- Avoid storing view-only grouped arrays as state; derive them from the current
  story snapshot.
- Avoid mutating React state objects in place. Clone the mock world before
  passing it to mutating mock helpers.
- Avoid adding new v4 UI behavior only to `src/mock/story.ts`; first define the
  backend/API shape or adapter mapping needed by the real service.

---

## Scenario: Admin Print Management

### 1. Scope / Trigger

- Trigger: the operator panel needs to inspect print delivery status and
  manually send an idea-specific ticket to the print queue.
- Scope: `/admin` frontend state, `src/api/hackathon.ts`, and backend print
  admin endpoints.

### 2. Signatures

- `GET /api/admin/print?limit=20`
- `POST /api/admin/print`
- Frontend helpers:
  - `fetchAdminPrintJobs(): Promise<ApiPrintJobsResponse>`
  - `requestIdeaPrint({ ideaId, kind }): Promise<ApiPrintJobsResponse>`

### 3. Contracts

- `POST /api/admin/print` request:
  - `ideaId`: number or frontend id string such as `idea_7`
  - `kind`: `receipt` or `certificate`
- Response:
  - `jobs`: recent print queue rows, newest first
  - `job`: the newly queued job for POST
  - each job includes `ticketId`, `kind`, `status`, and optional
    `ideaId`, `receiptNo`, `idea`, `investorName`

### 4. Validation & Error Matrix

- Missing or unknown `ideaId` -> backend `ApiError`
- Unsupported `kind` -> `REJECTED`
- Network/API failure in admin panel -> keep current UI and render the error in
  the admin status line

### 5. Good/Base/Bad Cases

- Good: operator enters `idea_7`, selects `receipt`, and sees a new `pending`
  job at the top of the queue.
- Base: admin panel polls `GET /api/admin/print` every few seconds and reflects
  `pending`, `printed`, or `dropped`.
- Bad: do not infer print success from button click; success requires the
  queue status to become `printed`.

### 6. Tests Required

- Frontend adapter test asserts `GET /api/admin/print` and
  `POST /api/admin/print` URLs, methods, and payload mapping.
- Backend service test asserts pending -> printed status after ack and manual
  idea print creation.
- HTTP contract test asserts the admin print endpoints are exposed.

### 7. Wrong vs Correct

#### Wrong

Marking a ticket as successful immediately after `POST /api/admin/print`.

#### Correct

Queue the job as `pending`; display success only after polling sees
`status: "printed"` from `GET /api/admin/print`.

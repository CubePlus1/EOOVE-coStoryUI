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
  `POST /api/admin/reset`, and `POST /api/host`. The admin panel must not be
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

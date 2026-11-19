# Shortlist controls — Ticket #78

## Delivery status

Frontend demo implemented with an explicit fixture transport. Backend integration and real-stack acceptance remain pending. This document defines the frontend contract chosen for this demo; it does not establish that the backend team has implemented or approved #61. Do not close #78 as fully integrated on the strength of fixture tests.

## HTTP contract v1

All requests use same-origin credentials and `Accept: application/json`. The server derives student identity from the authenticated session, never from a student ID supplied by the browser.

| Operation | Request | Successful response |
| --- | --- | --- |
| Returning shortlist | `GET /api/shortlist` | `200 { "universities": [University] }` |
| Save relationship, idempotent | `PUT /api/shortlist/{url-encoded-university-id}` with JSON `{ "university_id": "id" }` | `200 { "university": University }`, saved true |
| Remove relationship, idempotent | `DELETE /api/shortlist/{url-encoded-university-id}`, no body | `200 { "university": University }`, saved false |

`University` requires string `id`, string `name`, boolean `saved`. Optional display fields: `location`, `description`, `category`, `initials`. Read returns saved universities only. Mutation responses must identify the requested university and confirm the expected saved state. Unexpected/invalid responses produce failure feedback and never commit local changes.

`401`: ask the student to sign in. `404`: unknown university. `400`: invalid payload. Other unsuccessful statuses: display failure and allow retry. Network failures also preserve confirmed state. The client must not convert a failing real request into a fixture success.

Unsaving removes only the saved-university relationship. Task progress, discussion contributions, and other student data must survive. Backend permission enforcement and discussion-access updates are server responsibilities. A hidden or disabled control is not authorization.

## Preview

Run `node node_modules/vite/bin/vite.js` from the project, then open `/shortlist-preview.html`. The landing page is untouched. The preview explicitly injects `createDemoTransport`; `createShortlistClient()` without injection uses real fetch and has no fixture fallback.

The demo uses fictional universities, one seeded save, and its own browser-storage key `unipath.shortlist.preview.v1`. It does not access real accounts, task progress, or contributions. Refresh/reload retains successful demo saves; Reset demo restores the seeded shortlist. If storage is unavailable, saves last only for the current page session.

Use the All universities / My shortlist filter, Returning student / Signed out selector, next-request failures (500, 401, network), response delay, Reload shortlist, and Request inspector. Next-request failures are consumed once. Controls disable while a request is pending. Feedback preserves confirmed state, supports retry, announces changes, and restores keyboard focus after removal.

## Verification

`npm test` covers request methods, exact save payload, encoded IDs, response validation, duplicate suppression, confirmed-only updates, failure/retry, unauthenticated reads, simulated returning visits, and no silent fallback. All 22 tests (including the existing adapter tests) pass. Vite's multi-page production build passes and includes both HTML pages.

Browser checklist for this revision (not yet verified because the test server was unreachable from the browser and local-file navigation was blocked): save/unsave, pending state, saved-list filtering, errors, signed-out feedback, reload persistence, empty state, request inspector, keyboard focus, and narrow-screen layout. The fixture service performs no operation on task or contribution data.

Before real acceptance: reconcile this contract with #61, use the confirmed backend through the real client, verify session authentication and persistent returning data, verify progress/contribution retention server-side, and complete the real student-flow gates #54 and #55.

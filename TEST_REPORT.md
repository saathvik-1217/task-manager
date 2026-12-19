# Test Report

**Date:** 2026-12-19
**Environment:** macOS (arm64), Python 3.13.9, Node.js v22.24.0, npm 10.9.9

All results below are copied from real command output from this run.

## Summary

| Suite | Command | Passed | Failed | Notes |
|-------|---------|--------|--------|-------|
| Backend (pytest) | `cd backend && pytest --cov=. --cov-report=term-missing` | 76 | 0 | 25 unit + 51 API-level. Coverage **98%** |
| Frontend (Vitest) | `cd frontend && npx vitest run` | 34 | 0 | 6 test files |
| Smoke test (live servers) | `python scripts/smoke_test.py` | 13 | 0 | Run against uvicorn :8000 and Vite :5173 |
| Playwright frontend | `cd e2e && npm run test:ui` | 10 | 0 | Backend faked |
| Playwright integration | `cd e2e && npm run test:integration` | 6 | 0 | Real frontend + backend |
| Playwright backend API | `cd e2e && npm run test:api` | 8 | 0 | Real backend |
| Performance (Locust) | `python performance/run.py 50 60s` | ✅ | – | 2333 requests, 0.00% failed, p95 25 ms |
| Production build | `cd frontend && npm run build` | ✅ | – | Built with no errors |

## Manual checks
| Check | Result |
|-------|--------|
| `GET http://localhost:8000/docs` | 200 |
| `GET http://localhost:5173/` | 200 |
| Demo login (demo@example.com / Demo@1234) | 200, token returned |
| CORS header for origin `http://localhost:5173` | `access-control-allow-origin: http://localhost:5173` |
| CORS header for origin `http://evil.com` | none (blocked) |
| Real `tasks.db` unchanged by pytest | confirmed (file modification time unchanged) |
| `npm run lint` (oxlint) | 0 errors, 2 style warnings (fast-refresh export, setState in effect) |

## Backend coverage

```
Name                  Stmts   Miss  Cover   Missing
---------------------------------------------------
auth.py                  37      0   100%
database.py              14      4    71%   20-24
main.py                  16      0   100%
models.py                26      0   100%
routers/__init__.py       0      0   100%
routers/auth.py          28      0   100%
routers/tasks.py         63      0   100%
schemas.py               80      0   100%
---------------------------------------------------
TOTAL                   264      4    98%
```

The uncovered lines are the real `get_db()` (tests replace it with a test database) and one error branch inside the username validator.

Warning seen (does not affect results): `StarletteDeprecationWarning: Using httpx with starlette.testclient is deprecated`.

## Bugs found by the new tests (both fixed)

| Bug | Before | After |
|-----|--------|-------|
| `priority: null` or `status: null` on update | 500 server error | 400 with a message |
| Searching `%` or `_` | Acted as wildcards, returned unrelated tasks | Matched literally |

## Performance results

50 simulated users for 60 seconds, on one laptop with the load generator and server together. These numbers do not predict behaviour on a real server.

```
Type     Name                                                                          # reqs      # fails |    Avg     Min     Max    Med |   req/s  failures/s
--------|----------------------------------------------------------------------------|-------|-------------|-------|-------|-------|-------|--------|-----------
POST     /auth/login                                                                       50     0(0.00%) |    235     213     261    240 |    0.85        0.00
POST     /auth/register                                                                    50     0(0.00%) |    263     242     286    260 |    0.85        0.00
GET      /tasks                                                                           791     0(0.00%) |      5       1      33      5 |   13.50        0.00
POST     /tasks                                                                           347     0(0.00%) |      8       1      46      8 |    5.92        0.00
GET      /tasks/stats                                                                     487     0(0.00%) |      6       1      30      6 |    8.31        0.00
DELETE   /tasks/{id}                                                                      140     0(0.00%) |      7       2      27      7 |    2.39        0.00
PUT      /tasks/{id}                                                                      133     0(0.00%) |      7       1      16      8 |    2.27        0.00
GET      /tasks?search&priority                                                           335     0(0.00%) |      5       1      28      6 |    5.72        0.00
--------|----------------------------------------------------------------------------|-------|-------------|-------|-------|-------|-------|--------|-----------
         Aggregated                                                                      2333     0(0.00%) |     16       1     286      6 |   39.83        0.00

PERFORMANCE PASS: 2333 requests, 0.00% failed, p95 25 ms (limits: 1%, 1000 ms)
```

## Smoke test output

```
[PASS] Backend /docs loads
[PASS] Frontend loads
[PASS] Demo user can log in - status 200
[PASS] Register new user - status 201
[PASS] Login returns a token
[PASS] Create task - id 7
[PASS] Search task by title - 1 result(s)
[PASS] Filter by status + priority
[PASS] Mark task complete - Completed
[PASS] Stats are correct - {'total': 1, 'pending': 0, 'in_progress': 0, 'completed': 1}
[PASS] Another user cannot access the task - codes [404, 404, 404]
[PASS] Delete task - status 204
[PASS] Unauthenticated request rejected

13/13 steps passed
```

## Backend test cases (pytest)

| Test | Purpose |
|------|---------|
| test_auth::test_register_success | New user can register (201) |
| test_auth::test_register_duplicate_email | Same email again → 409 |
| test_auth::test_register_duplicate_email_is_case_insensitive | NEW@… counts as the same email → 409 |
| test_auth::test_register_duplicate_username | Same username again → 409 |
| test_auth::test_register_weak_password_too_short | Password under 8 chars → 422 |
| test_auth::test_register_weak_password_no_digit | Password without a number → 422 |
| test_auth::test_register_invalid_email | Malformed email → 422 |
| test_auth::test_register_invalid_username | Username with spaces/symbols → 422 |
| test_auth::test_login_success | Correct login returns bearer token and user |
| test_auth::test_login_wrong_password | Wrong password → 401 |
| test_auth::test_login_unknown_user | Unknown email → 401 |
| test_auth::test_password_hash_never_returned | No password/hash in register, login or /me responses |
| test_auth::test_me_returns_current_user | /auth/me returns the logged-in user |
| test_auth::test_token_required | No token → 401 |
| test_auth::test_invalid_token | Garbage token → 401 |
| test_auth::test_expired_token | Expired token → 401 |
| test_auth::test_token_for_deleted_user | Valid token for non-existent user → 401 |
| test_tasks::test_create_task | Create with all fields (201) |
| test_tasks::test_create_task_defaults | Defaults: Medium / To Do / no due date |
| test_tasks::test_list_tasks | List returns own tasks |
| test_tasks::test_get_one_task | Get a task by id |
| test_tasks::test_update_task | Update title, priority, status |
| test_tasks::test_partial_update_keeps_other_fields | Fields not sent stay unchanged |
| test_tasks::test_updated_at_changes_on_edit | updated_at changes, created_at doesn't |
| test_tasks::test_mark_complete | PATCH /complete sets Completed |
| test_tasks::test_delete_task | Delete → 204, then 404 |
| test_tasks::test_missing_task_returns_404 | GET/PUT/PATCH/DELETE on missing id → 404 |
| test_tasks::test_empty_title_rejected | "", spaces-only or missing title → 422 |
| test_tasks::test_empty_title_rejected_on_update | Blank title on update → 422 |
| test_tasks::test_null_title_rejected_on_update | title: null on update → 400 |
| test_tasks::test_invalid_priority_rejected | Unknown priority → 422 |
| test_tasks::test_invalid_status_rejected | Unknown status → 422 |
| test_tasks::test_invalid_date_rejected | Impossible/non-date due_date → 422 |
| test_tasks::test_health_endpoint | GET / health check |
| test_isolation::test_other_user_cannot_view_task | B gets 404 viewing A's task |
| test_isolation::test_other_user_cannot_edit_task | B gets 404 editing; A's task unchanged |
| test_isolation::test_other_user_cannot_complete_task | B gets 404 completing A's task |
| test_isolation::test_other_user_cannot_delete_task | B gets 404 deleting; task still exists |
| test_isolation::test_other_user_list_and_stats_exclude_task | A's task absent from B's list, search and stats |
| test_filters::test_search_case_insensitive_partial | "REPO" finds "Write report" and "Report bug" |
| test_filters::test_filter_by_status | status filter |
| test_filters::test_filter_by_priority | priority filter |
| test_filters::test_combined_search_status_priority | search + status + priority together |
| test_filters::test_no_results | No match → empty list |
| test_filters::test_invalid_filter_value | Bad filter values → 422 |
| test_stats::test_stats_empty | All zeros for a new user |
| test_stats::test_stats_counts | Correct counts per status |
| test_stats::test_stats_update_after_changes | Counts follow create → edit → complete → delete |

## Frontend test cases (Vitest + React Testing Library)

| Test | Purpose |
|------|---------|
| api › formatError › handles a plain string | Error text passed through |
| api › formatError › handles validation lists | FastAPI 422 list → "title: Title cannot be empty" |
| api › formatError › has a fallback | Unknown error → generic message |
| api › sends the token and only non-empty query params | Bearer header sent; empty filters omitted from URL |
| api › throws a readable error message | API `detail` becomes the thrown message |
| api › fires a logout event on 401 when logged in | Expired token triggers logout |
| api › explains when the server is unreachable | Friendly message when backend is down |
| ProtectedRoute › redirects to login when not logged in | Unauthenticated user sees login page |
| ProtectedRoute › shows the dashboard when logged in | Authenticated user sees dashboard |
| ProtectedRoute › logs out when the server rejects the token | 401 sends user back to login |
| Dashboard › renders tasks from the API | Mocked tasks displayed with badges |
| Dashboard › shows correct counts on the stat cards | Cards show API stats |
| Dashboard › shows an empty message when there are no tasks | Empty state |
| Dashboard › shows an error banner when loading fails | Error state |
| Dashboard › sends search, status and priority to the API | Filter controls produce correct API params |
| Dashboard › marks a task complete | Complete button calls API |
| Dashboard › asks for confirmation before deleting | Dialog appears; cancel does nothing; confirm deletes |
| Login › renders the form | Fields and button present |
| Login › shows a validation error when fields are empty | Client-side validation |
| Login › shows the API error message on wrong credentials | API error displayed |
| Login › logs in and shows the dashboard | Success flow stores token, navigates |
| Register › validateRegister (7 tests) | Valid input, required, email, username, length, strength, matching passwords |
| Register › shows a validation error and does not call the API | Form blocks bad input |
| Register › shows API errors such as a duplicate email | 409 message displayed |
| TaskModal › requires a title | Blank title blocked with message |
| TaskModal › creates a task with the form values | Correct payload sent |
| TaskModal › edits an existing task with pre-filled values | Edit flow |
| TaskModal › shows API errors inside the modal | Server validation error displayed |

## Added tests

| Test | Purpose |
|------|---------|
| test_unit_auth::test_bad_tokens_are_rejected[eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIn0.T0a5KtMR8aX1A0nQG43dOR9mPlSv--Bd0AYjImyihDo] | Unit test |
| test_unit_auth::test_bad_tokens_are_rejected[garbage] | Unit test |
| test_unit_auth::test_bad_tokens_are_rejected[token2] | Unit test |
| test_unit_auth::test_bad_tokens_are_rejected[token3] | Unit test |
| test_unit_auth::test_current_user_is_loaded_from_token | Unit test |
| test_unit_auth::test_hash_is_not_plain_text_and_is_salted | Unit test |
| test_unit_auth::test_token_contains_user_id_and_future_expiry | Unit test |
| test_unit_auth::test_verify_password | Unit test |
| test_unit_schemas::test_invalid_task_fields[fields0] | Unit test |
| test_unit_schemas::test_invalid_task_fields[fields1] | Unit test |
| test_unit_schemas::test_invalid_task_fields[fields2] | Unit test |
| test_unit_schemas::test_invalid_task_fields[fields3] | Unit test |
| test_unit_schemas::test_invalid_task_fields[fields4] | Unit test |
| test_unit_schemas::test_invalid_user_fields[email-nope] | Unit test |
| test_unit_schemas::test_invalid_user_fields[password-1234567890] | Unit test |
| test_unit_schemas::test_invalid_user_fields[password-a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1] | Unit test |
| test_unit_schemas::test_invalid_user_fields[password-lettersonly] | Unit test |
| test_unit_schemas::test_invalid_user_fields[password-short1] | Unit test |
| test_unit_schemas::test_invalid_user_fields[username-ab] | Unit test |
| test_unit_schemas::test_task_date_is_parsed | Unit test |
| test_unit_schemas::test_task_defaults_and_title_trimmed | Unit test |
| test_unit_schemas::test_update_only_reports_sent_fields | Unit test |
| test_unit_schemas::test_valid_user_and_username_is_trimmed | Unit test |
| test_tasks::test_null_priority_or_status_rejected_on_update (2 cases) | Regression: null no longer crashes |
| test_filters::test_search_wildcards_are_literal | Regression: % and _ are literal |
| Playwright api › another user gets 404 | api test |
| Playwright api › health check and Swagger docs | api test |
| Playwright api › invalid input gets 422 | api test |
| Playwright api › register, login and current user | api test |
| Playwright api › requests without a valid token get 401 | api test |
| Playwright api › search treats % and _ as normal characters | api test |
| Playwright api › setting priority or status to null is rejected, not a crash | api test |
| Playwright api › task endpoints | api test |
| Playwright integration › an invalid token sends the user back to login | integration test |
| Playwright integration › duplicate email shows the backend error | integration test |
| Playwright integration › one user never sees another user's tasks | integration test |
| Playwright integration › register, log out and log back in | integration test |
| Playwright integration › search and filters return real results | integration test |
| Playwright integration › task changes are saved in the database | integration test |
| Playwright ui › cancelling a delete keeps the task | ui test |
| Playwright ui › create, edit, complete and delete from the UI | ui test |
| Playwright ui › dashboard shows tasks and counts | ui test |
| Playwright ui › layout fits a phone screen | ui test |
| Playwright ui › login form validates empty fields | ui test |
| Playwright ui › login shows the server error | ui test |
| Playwright ui › modal requires a title | ui test |
| Playwright ui › protected page redirects to login | ui test |
| Playwright ui › register form checks that passwords match | ui test |
| Playwright ui › search and filters are sent to the API | ui test |

# Test Report

**Date:** 2026-12-18
**Environment:** macOS (arm64), Python 3.13.9, Node.js v22.24.0, npm 10.9.9

All results below are copied from real command output from this run.

## Summary

| Suite | Command | Passed | Failed | Notes |
|-------|---------|--------|--------|-------|
| Backend (pytest) | `cd backend && pytest --cov=. --cov-report=term-missing` | 48 | 0 | Coverage **98%** (target 85%) |
| Frontend (Vitest) | `cd frontend && npx vitest run` | 34 | 0 | 6 test files |
| Smoke test (live servers) | `python scripts/smoke_test.py` | 13 | 0 | Run against uvicorn :8000 and Vite :5173 |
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
routers/tasks.py         62      0   100%
schemas.py               80      1    99%   35
---------------------------------------------------
TOTAL                   263      5    98%
```

The uncovered lines are the real `get_db()` (tests replace it with a test database) and one error branch inside the username validator.

Warning seen (does not affect results): `StarletteDeprecationWarning: Using httpx with starlette.testclient is deprecated`.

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

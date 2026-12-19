# AI Usage Log

**Tool used:** Claude Code (Anthropic, model Claude Opus 5.5)

| Date | Prompt summary | What AI generated | What I reviewed/changed |
|------|----------------|-------------------|-------------------------|
| 2026-12-18 | Check prerequisites | Checked Python 3.13.9 and Git; found Node.js missing and installed Node 22 LTS into `~/.local/node` (checksum verified) | Confirmed `node --version` works in a new terminal |
| 2026-12-18 | Build full task manager app (one-shot spec) | Project plan: structure, endpoints, testing approach | Reviewed plan before approving build |
| 2026-12-18 | Backend core | `database.py`, `models.py`, `schemas.py`, `auth.py`, `main.py`, `.env`/`.env.example`, pinned `requirements.txt` | Checked that the password hash is never in `UserOut`, CORS is limited to :5173, and there is no raw SQL |
| 2026-12-18 | Auth and task routers | `routers/auth.py`, `routers/tasks.py` with owner-scoped queries, search/filter, stats, complete | Replaced a confusing workaround for the `status` query name with `Query(alias="status")` |
| 2026-12-18 | Seed data | `seed.py` (demo user + 6 tasks, safe to re-run) | Ran it twice to confirm it doesn't duplicate data |
| 2026-12-18 | Backend tests | `conftest.py` (in-memory DB), 5 test files, 48 tests | Verified `tasks.db` untouched; 98% coverage |
| 2026-12-18 | Frontend | Vite React app, `api.js`, `AuthContext`, pages, components, responsive CSS | Moved `validateRegister` to `validation.js` after lint warning |
| 2026-12-18 | Frontend tests | 6 Vitest files, 34 tests with mocked API | Fixed one test that fired the logout event before a realistic network delay |
| 2026-12-18 | Smoke test + manual checks | `scripts/smoke_test.py`; started both servers; checked /docs, frontend, demo login, CORS | 13/13 PASS |
| 2026-12-18 | Documentation | README.md, GUIDE.md, TEST_REPORT.md (from real output), this log | Read through for accuracy against the code |
| 2026-12-19 | Add the missing test types | Backend unit tests, Playwright UI/integration/API tests, Locust load test (Claude Sonnet 5.5) | Fixed two bugs the tests found (null priority/status crash, search wildcards); re-ran all suites |

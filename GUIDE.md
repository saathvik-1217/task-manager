# Task Manager – Complete Guide

## 1. Open and run from scratch

You need **two terminals**: one for the backend and one for the frontend. Keep both open while you use the app.

### First-time setup

**macOS / Linux**
```bash
# Terminal 1 – backend
cd task-manager/backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python3 -c "import secrets; print(secrets.token_hex(32))"   # paste the result into .env as SECRET_KEY
python seed.py
uvicorn main:app --reload --port 8000

# Terminal 2 – frontend
cd task-manager/frontend
npm install
cp .env.example .env
npm run dev
```

**Windows (PowerShell or Command Prompt)**
```bat
:: Terminal 1 – backend
cd task-manager\backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
python -c "import secrets; print(secrets.token_hex(32))"
:: paste the result into .env as SECRET_KEY
python seed.py
uvicorn main:app --reload --port 8000

:: Terminal 2 – frontend
cd task-manager\frontend
npm install
copy .env.example .env
npm run dev
```

> If PowerShell blocks `venv\Scripts\activate`, run once: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

### Every time after that
- Terminal 1: `cd backend` → activate venv (`source venv/bin/activate` or `venv\Scripts\activate`) → `uvicorn main:app --reload --port 8000`
- Terminal 2: `cd frontend` → `npm run dev`
- Stop either server with **Ctrl + C**.

> **Note for this computer:** Node.js was installed into `~/.local/node` (no admin rights needed) and added to `PATH` in `~/.zshrc`. Open a **new** terminal so `node` and `npm` are found.

## 2. URLs and files

| What | Where |
|------|-------|
| Frontend (the app) | http://localhost:5173 |
| Backend API | http://localhost:8000 |
| Swagger / interactive API docs | http://localhost:8000/docs |
| SQLite database file | `backend/tasks.db` (created automatically; delete it and re-run `python seed.py` to reset) |

## 3. Environment variables

### `backend/.env`
| Variable | Example | Meaning |
|----------|---------|---------|
| `SECRET_KEY` | 64 hex characters | Signs JWT tokens. Anyone with it can forge logins, so keep it secret. The backend won't start while it is missing or still `change-me`. |
| `ALGORITHM` | `HS256` | JWT signing algorithm. |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `60` | How long a login lasts before you must log in again. |
| `DATABASE_URL` | `sqlite:///./tasks.db` | Where the database lives (relative to `backend/`). |
| `FRONTEND_ORIGIN` | `http://localhost:5173` | The only website allowed to call the API (CORS). |

### `frontend/.env`
| Variable | Example | Meaning |
|----------|---------|---------|
| `VITE_API_URL` | `http://localhost:8000` | Where the React app sends API requests. |

### Commit vs never commit
| ✅ Commit | ❌ Never commit |
|----------|----------------|
| `backend/.env.example`, `frontend/.env.example` | `backend/.env`, `frontend/.env` |
| All source code, tests, docs | `backend/tasks.db` |
| `requirements.txt`, `package.json`, `package-lock.json` | `venv/`, `node_modules/`, `dist/`, `__pycache__/`, `.coverage`, `htmlcov/` |

All of the "never commit" items are already listed in `.gitignore`.

## 4. Demo credentials

| Email | Password |
|-------|----------|
| demo@example.com | Demo@1234 |

The demo account has 6 sample tasks covering every priority (High/Medium/Low) and status (To Do/In Progress/Completed).

## 5. Features and how to use them

| Feature | How to use it in the UI |
|---------|------------------------|
| **Register** | On the login page click **Register**. Enter email, username (3–50 letters/numbers/_), password (8+ characters, with a letter and a number) and confirm it. You are logged in automatically. |
| **Login** | Enter email + password, click **Log in**. Wrong details show "Incorrect email or password". |
| **Logout** | Click **Log out** at the top right. |
| **Protected pages** | Opening http://localhost:5173 while logged out sends you to the login page. If your token expires, you are logged out automatically. |
| **Dashboard cards** | Four cards at the top show Total, To Do, In Progress and Completed counts. They update after every change. |
| **View tasks** | Your tasks appear as cards with priority, status and due date badges. You only ever see your own tasks. |
| **Create task** | Click **+ New task**, fill in the form (title is required), click **Save**. |
| **Edit task** | Click **Edit** on a task, change fields, click **Save**. |
| **Delete task** | Click **Delete**. A confirmation box appears; click **Yes, delete** (or **Cancel**). |
| **Mark complete** | Click **✓ Complete** on any unfinished task. |
| **Search** | Type in "Search by title…". It matches any part of the title, ignoring case, and runs when you stop typing. |
| **Filter** | Use the status and priority dropdowns. They combine with each other and with search. |
| **Errors and loading** | "Loading tasks…" appears while data loads. Problems (server down, invalid input) appear in a red box. |
| **Mobile** | On narrow screens the cards switch to 2 columns and the filters and task buttons stack vertically. |

## 6. API endpoints

All task endpoints need the header `Authorization: Bearer <token>`. In Swagger, log in via `/auth/login`, copy `access_token`, then click **Authorize** and paste it.

| Method | Path | Purpose | Auth |
|--------|------|---------|------|
| GET | `/` | Health check | No |
| POST | `/auth/register` | Create account → 201, 409 if email/username taken, 422 if invalid | No |
| POST | `/auth/login` | Body `{email, password}` → `{access_token, token_type, user}`; 401 if wrong | No |
| GET | `/auth/me` | Logged-in user's info | Yes |
| GET | `/tasks` | List your tasks. Optional query: `search`, `status`, `priority` | Yes |
| GET | `/tasks/stats` | `{total, pending, in_progress, completed}` | Yes |
| POST | `/tasks` | Create task → 201 | Yes |
| GET | `/tasks/{id}` | One task; 404 if missing or not yours | Yes |
| PUT | `/tasks/{id}` | Update any fields (only fields sent are changed) | Yes |
| PATCH | `/tasks/{id}/complete` | Set status to Completed | Yes |
| DELETE | `/tasks/{id}` | Delete → 204 | Yes |

**Status codes used:** 200 OK, 201 Created, 204 No Content, 400 bad request (e.g. title set to null), 401 not logged in / bad token, 404 not found (also returned for other users' tasks, so nobody can learn which task IDs exist), 409 duplicate email/username, 422 validation error. 403 is never needed because ownership is checked inside the database query.

## 7. Data model

**users**
| Column | Type | Notes |
|--------|------|-------|
| id | integer | primary key |
| email | string | unique, stored in lowercase |
| username | string | unique |
| hashed_password | string | bcrypt hash, never returned by the API |
| created_at | datetime | |

**tasks**
| Column | Type | Notes |
|--------|------|-------|
| id | integer | primary key |
| title | string(200) | required, cannot be blank |
| description | text | optional |
| priority | string | `High`, `Medium` (default), `Low` |
| status | string | `To Do` (default), `In Progress`, `Completed` |
| due_date | date | optional, `YYYY-MM-DD` |
| created_at | datetime | set on create |
| updated_at | datetime | changes on every edit |
| owner_id | integer | foreign key → users.id |

## 8. Running the tests

### Backend (pytest)
```bash
cd backend
source venv/bin/activate        # Windows: venv\Scripts\activate
pytest --cov=. --cov-report=term-missing
```
Tests use a fresh **in-memory** database (see `tests/conftest.py`), so your real `tasks.db` is never touched.

| File | Covers |
|------|--------|
| `tests/conftest.py` | Fixtures: test client, in-memory DB, two logged-in users (alice, bob), `make_task` helper |
| `tests/test_auth.py` | Register (success, duplicates, weak password, bad email/username), login (success, wrong password, unknown user), no password hash leaks, missing/invalid/expired tokens |
| `tests/test_tasks.py` | Create, list, get, update, partial update, complete, delete, 404s, validation (empty title, bad priority/status/date), `updated_at` changes |
| `tests/test_isolation.py` | User B cannot view/edit/complete/delete user A's tasks and does not see them in list or stats |
| `tests/test_filters.py` | Case-insensitive partial search, status filter, priority filter, all combined, no results, invalid filter values |
| `tests/unit/test_unit_auth.py` | Unit tests: hashing, token creation, token rejection (database mocked) |
| `tests/unit/test_unit_schemas.py` | Unit tests: user and task validation rules |
| `tests/test_stats.py` | Counts are correct and update after create/edit/complete/delete |

### Frontend (Vitest + React Testing Library)
```bash
cd frontend
npm test
```
The API is mocked, so the backend does not need to be running.

| File | Covers |
|------|--------|
| `src/__tests__/Login.test.jsx` | Form renders, empty-field validation, API error shown, successful login |
| `src/__tests__/Register.test.jsx` | All validation rules, API error (duplicate email) shown |
| `src/__tests__/ProtectedRoute.test.jsx` | Redirect to login when logged out, dashboard when logged in, auto-logout on bad token |
| `src/__tests__/Dashboard.test.jsx` | Tasks render, stat cards counts, empty state, error state, search/filter API params, mark complete, delete confirmation |
| `src/__tests__/TaskModal.test.jsx` | Title required, create, edit with pre-filled values, API errors inside the modal |
| `src/__tests__/api.test.js` | Error formatting, Bearer token sent, empty params dropped, 401 triggers logout, server unreachable message |

### End-to-end smoke test
Start both servers (section 1), then from the project root:
```bash
backend/venv/bin/python scripts/smoke_test.py      # Windows: backend\venv\Scripts\python scripts\smoke_test.py
```
It prints PASS/FAIL for each step: docs and frontend load, demo login, register, login, create, search, filter, complete, stats, another user blocked, delete, unauthenticated request rejected. It creates a few throwaway `smoke_...`/`intruder_...` users in `tasks.db`. That is harmless.

### Playwright (UI, integration and backend API)
One-time setup:
```bash
cd e2e
npm install
npx playwright install chromium
```
The backend venv from section 1 must exist. Then:
```bash
npm test                   # all three groups
npm run test:ui            # frontend only, backend faked
npm run test:integration   # real frontend + real backend
npm run test:api           # backend API only
npx playwright show-report # open the HTML report
```
Playwright starts its own servers on ports **8100** and **5174** with a temporary database, so your app and `tasks.db` are not touched.

| File | Covers |
|------|--------|
| `e2e/tests/ui/ui.spec.js` | Login/register validation, protected route, task create/edit/complete/delete, confirmation, search/filter parameters, phone layout |
| `e2e/tests/integration/app.spec.js` | Register/login/logout, saving to the database, search and filters, user isolation, invalid token |
| `e2e/tests/api/api.spec.js` | Every endpoint, status codes, validation, ownership, null fields, wildcard search |

### Performance test (Locust)
```bash
cd task-manager
backend/venv/bin/pip install -r backend/requirements-dev.txt
backend/venv/bin/python performance/run.py 50 60s     # users, duration
# Windows: backend\venv\Scripts\pip and backend\venv\Scripts\python
```
It starts its own backend on port **8200** with a temporary database. It passes if at most 1% of requests fail and 95% finish within 1000 ms.

## 9. Common problems and fixes

| Problem | Fix |
|---------|-----|
| `Address already in use` / port 8000 or 5173 busy | Another server is still running. Close the old terminal, or find and stop it: macOS/Linux `lsof -i :8000` then `kill <PID>`; Windows `netstat -ano \| findstr :8000` then `taskkill /PID <PID> /F`. |
| Browser console says **CORS error** | Make sure you open the app at exactly `http://localhost:5173` (not `127.0.0.1`), and `FRONTEND_ORIGIN` in `backend/.env` matches. Restart the backend after editing `.env`. |
| "Cannot reach the server" in the app | The backend isn't running, or `VITE_API_URL` in `frontend/.env` is wrong. Restart `npm run dev` after editing `.env`. |
| `ModuleNotFoundError: No module named 'fastapi'` | The venv isn't active. Run `source venv/bin/activate` (Windows `venv\Scripts\activate`), then `pip install -r requirements.txt`. |
| `Cannot find module` / `vite: command not found` | Run `npm install` inside `frontend/`. |
| `node: command not found` | Open a new terminal, or install Node.js 22 LTS from https://nodejs.org. |
| Logged out unexpectedly | Your token expired (60 minutes by default). Log in again. |
| Want a clean database | Stop the backend, delete `backend/tasks.db`, run `python seed.py`, start the backend. |

## 10. Uploading to GitHub safely

1. Check that secrets are ignored:
   ```bash
   cd task-manager
   git init                    # already done
   git add .
   git status                  # .env and tasks.db must NOT appear
   git ls-files | grep -E "\.env$|tasks\.db"   # must print nothing
   ```
2. Commit: `git commit -m "Task manager app"`
3. Create an **empty** repository on github.com (don't add a README there).
4. Connect and push:
   ```bash
   git branch -M main
   git remote add origin https://github.com/<your-username>/task-manager.git
   git push -u origin main
   ```
5. If you ever commit a `.env` by mistake: generate a new `SECRET_KEY`, run `git rm --cached backend/.env`, and commit again. The old key is still in Git history, so treat it as leaked.

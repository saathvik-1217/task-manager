# Task Manager

A full-stack task management web app that runs entirely on your computer.

- **Frontend:** React + Vite → http://localhost:5173
- **Backend:** Python + FastAPI → http://localhost:8000 (Swagger docs at http://localhost:8000/docs)
- **Database:** SQLite file at `backend/tasks.db` (SQLAlchemy ORM)
- **Auth:** JWT Bearer tokens, bcrypt-hashed passwords

For the full step-by-step guide (Windows + macOS, every feature, troubleshooting), see **[GUIDE.md](GUIDE.md)**.

## Prerequisites

| Tool | Version | Check with |
|------|---------|-----------|
| Python | 3.10+ | `python3 --version` |
| Node.js | 20+ (22 LTS recommended) | `node --version` |
| Git | any | `git --version` |

## Backend setup

```bash
cd backend
python3 -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env              # Windows: copy .env.example .env
# edit .env and set SECRET_KEY to a long random string:
python -c "import secrets; print(secrets.token_hex(32))"
python seed.py                    # creates demo user + sample tasks
uvicorn main:app --reload --port 8000
```

## Frontend setup

```bash
cd frontend
npm install
cp .env.example .env              # Windows: copy .env.example .env
npm run dev
```

Open http://localhost:5173 and log in with **demo@example.com / Demo@1234**.

## Run tests

```bash
# Backend (from backend/, venv active)
pytest --cov=. --cov-report=term-missing

# Frontend (from frontend/)
npm test

# End-to-end smoke test (both servers must be running; from the project root)
python scripts/smoke_test.py

# Playwright: UI, integration and API tests (from e2e/; first time: npm install && npx playwright install chromium)
npm test

# Performance test (from the project root, after installing backend/requirements-dev.txt)
backend/venv/bin/python performance/run.py 50 60s
```

## API overview

| Method | Path | Purpose | Auth |
|--------|------|---------|------|
| POST | `/auth/register` | Create account | No |
| POST | `/auth/login` | Get JWT token | No |
| GET | `/auth/me` | Current user | Yes |
| GET | `/tasks?search=&status=&priority=` | List own tasks (search + filters) | Yes |
| GET | `/tasks/stats` | Counts for dashboard | Yes |
| POST | `/tasks` | Create task | Yes |
| GET | `/tasks/{id}` | Get one task | Yes |
| PUT | `/tasks/{id}` | Update task | Yes |
| PATCH | `/tasks/{id}/complete` | Mark complete | Yes |
| DELETE | `/tasks/{id}` | Delete task | Yes |

## Project structure

```
task-manager/
├── backend/    FastAPI app, models, routers, seed script, pytest tests
├── frontend/   React app (pages, components, Vitest tests)
├── scripts/    smoke_test.py (end-to-end test against live servers)
├── e2e/        Playwright UI, integration and API tests
├── performance/ Locust load test
├── GUIDE.md, TEST_REPORT.md, AI_USAGE_LOG.md
```

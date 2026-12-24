"""FastAPI app entry point. Run with: uvicorn main:app --reload"""
import os

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

import models  # noqa: F401  (registers tables on Base)
from sqlalchemy import inspect, text

from database import Base, engine
from routers import auth, tasks

load_dotenv()

def migrate_username_keys():
    """Add the canonical username key to databases created by older versions."""
    inspector = inspect(engine)
    if "users" not in inspector.get_table_names():
        return

    if "username_key" not in {column["name"] for column in inspector.get_columns("users")}:
        with engine.begin() as connection:
            connection.execute(text("ALTER TABLE users ADD COLUMN username_key VARCHAR(150)"))
            rows = connection.execute(text("SELECT id, username FROM users")).all()
            keys = [username.casefold() for _, username in rows]
            if len(keys) != len(set(keys)):
                raise RuntimeError(
                    "Cannot migrate usernames: existing users collide under Unicode casefold. "
                    "Resolve the duplicate usernames and restart."
                )
            for (user_id, _), username_key in zip(rows, keys):
                connection.execute(
                    text("UPDATE users SET username_key = :username_key WHERE id = :user_id"),
                    {"username_key": username_key, "user_id": user_id},
                )


migrate_username_keys()
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Task Manager API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(tasks.router)


@app.get("/", tags=["health"])
def health():
    return {"status": "ok", "docs": "/docs"}

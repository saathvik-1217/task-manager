"""Create a demo user and sample tasks. Safe to run more than once."""
from datetime import date, timedelta

import models  # noqa: F401
from auth import hash_password
from database import Base, SessionLocal, engine
from models import Task, User

DEMO_EMAIL = "demo@example.com"
DEMO_PASSWORD = "Demo@1234"

SAMPLE_TASKS = [
    ("Prepare project presentation", "Slides for the final review", "High", "To Do", 2),
    ("Fix login bug", "Users get logged out too early", "High", "In Progress", 1),
    ("Write unit tests", "Cover the task API", "Medium", "In Progress", 5),
    ("Update README", "Add setup steps", "Medium", "Completed", -1),
    ("Buy groceries", "Milk, eggs, bread", "Low", "To Do", 3),
    ("Clean up old branches", "", "Low", "Completed", None),
]


def seed():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == DEMO_EMAIL).first()
        if user is None:
            user = User(
                email=DEMO_EMAIL,
                username="demo",
                username_key="demo",
                hashed_password=hash_password(DEMO_PASSWORD),
            )
            db.add(user)
            db.commit()
            db.refresh(user)

        if db.query(Task).filter(Task.owner_id == user.id).count() == 0:
            for title, desc, priority, status, days in SAMPLE_TASKS:
                due = date.today() + timedelta(days=days) if days is not None else None
                db.add(Task(title=title, description=desc, priority=priority,
                            status=status, due_date=due, owner_id=user.id))
            db.commit()

        count = db.query(Task).filter(Task.owner_id == user.id).count()
        print(f"Demo user ready: {DEMO_EMAIL} / {DEMO_PASSWORD} ({count} tasks)")
    finally:
        db.close()


if __name__ == "__main__":
    seed()

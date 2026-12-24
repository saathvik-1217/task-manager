"""Task CRUD, search/filter and stats. Every query is limited to the logged-in user."""
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from auth import get_current_user
from database import get_db
from models import Task, User
from schemas import Priority, Stats, Status, TaskCreate, TaskOut, TaskUpdate

router = APIRouter(prefix="/tasks", tags=["tasks"])

MAX_ID = 2**63 - 1  # largest integer the database can store


def get_own_task(task_id: int, db: Session, user: User) -> Task:
    """Find a task that belongs to this user. Other users' tasks look like 'not found'."""
    task = None
    if 0 < task_id <= MAX_ID:
        task = db.query(Task).filter(Task.id == task_id, Task.owner_id == user.id).first()
    if task is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Task not found")
    return task


@router.get("", response_model=list[TaskOut])
def list_tasks(
    search: Optional[str] = None,
    # Sent as ?status=...; renamed in Python so it doesn't hide fastapi.status.
    status_filter: Optional[Status] = Query(default=None, alias="status"),
    priority: Optional[Priority] = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    query = db.query(Task).filter(Task.owner_id == user.id)
    if search:
        # autoescape makes % and _ match literally instead of acting as wildcards.
        query = query.filter(func.lower(Task.title).contains(search.strip().lower(), autoescape=True))
    if status_filter:
        query = query.filter(Task.status == status_filter.value)
    if priority:
        query = query.filter(Task.priority == priority.value)
    return query.order_by(Task.created_at.desc(), Task.id.desc()).all()


@router.get("/stats", response_model=Stats)
def task_stats(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    base = db.query(Task).filter(Task.owner_id == user.id)
    return Stats(
        total=base.count(),
        pending=base.filter(Task.status == Status.todo.value).count(),
        in_progress=base.filter(Task.status == Status.in_progress.value).count(),
        completed=base.filter(Task.status == Status.completed.value).count(),
    )


@router.post("", response_model=TaskOut, status_code=status.HTTP_201_CREATED)
def create_task(data: TaskCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    task = Task(
        title=data.title,
        description=data.description or "",
        priority=data.priority.value,
        status=data.status.value,
        due_date=data.due_date,
        owner_id=user.id,
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


@router.get("/{task_id}", response_model=TaskOut)
def get_task(task_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return get_own_task(task_id, db, user)


@router.put("/{task_id}", response_model=TaskOut)
def update_task(
    task_id: int, data: TaskUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    task = get_own_task(task_id, db, user)
    for field, value in data.model_dump(exclude_unset=True).items():
        if field in ("title", "priority", "status") and value is None:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, f"{field.capitalize()} cannot be empty")
        if hasattr(value, "value"):  # enums -> plain strings
            value = value.value
        setattr(task, field, value)
    db.commit()
    db.refresh(task)
    return task


@router.patch("/{task_id}/complete", response_model=TaskOut)
def complete_task(task_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    task = get_own_task(task_id, db, user)
    task.status = Status.completed.value
    db.commit()
    db.refresh(task)
    return task


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(task_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    task = get_own_task(task_id, db, user)
    db.delete(task)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)

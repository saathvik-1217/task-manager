"""Unit tests for the validation rules."""
from datetime import date

import pytest
from pydantic import ValidationError

from schemas import Priority, Status, TaskCreate, TaskUpdate, UserCreate


def user(**overrides):
    return UserCreate(**{"email": "a@example.com", "username": "alice", "password": "Secret123", **overrides})


def test_valid_user_and_username_is_trimmed():
    assert user(username="  alice  ").username == "alice"


@pytest.mark.parametrize("field,value", [
    ("email", "nope"),
    ("username", "ab"),
    ("username", "a b c"),
    ("username", "  a  "),
    ("password", "short1"),
    ("password", "lettersonly"),
    ("password", "1234567890"),
    ("password", "a1" * 40),
    ("password", "é" * 40 + "abc1"),  # 44 characters but 84 bytes
    ("password", "Secret\x00123"),
])
def test_invalid_user_fields(field, value):
    with pytest.raises(ValidationError):
        user(**{field: value})


def test_task_defaults_and_title_trimmed():
    task = TaskCreate(title="  Hello  ")
    assert (task.title, task.priority, task.status, task.due_date) == ("Hello", Priority.medium, Status.todo, None)


def test_task_date_is_parsed():
    assert TaskCreate(title="x", due_date="2030-02-28").due_date == date(2030, 2, 28)


@pytest.mark.parametrize("fields", [
    {"title": "   "},
    {"title": "x" * 201},
    {"title": "x", "priority": "urgent"},
    {"title": "x", "status": "done"},
    {"title": "x", "due_date": "2030-02-30"},
])
def test_invalid_task_fields(fields):
    with pytest.raises(ValidationError):
        TaskCreate(**fields)


def test_update_only_reports_sent_fields():
    assert TaskUpdate(description="d").model_dump(exclude_unset=True) == {"description": "d"}

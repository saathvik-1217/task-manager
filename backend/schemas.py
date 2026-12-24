"""Pydantic schemas: validate incoming data and shape outgoing data."""
from datetime import date, datetime
from enum import Enum
from typing import Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class Priority(str, Enum):
    high = "High"
    medium = "Medium"
    low = "Low"


class Status(str, Enum):
    todo = "To Do"
    in_progress = "In Progress"
    completed = "Completed"


# ---------- Users ----------

class UserCreate(BaseModel):
    email: EmailStr
    username: str = Field(min_length=3, max_length=50)
    password: str = Field(min_length=8, max_length=72)

    @field_validator("username")
    @classmethod
    def username_clean(cls, value: str) -> str:
        value = value.strip()
        if not value.replace("_", "").isalnum():
            raise ValueError("Username may contain only letters, numbers and underscores")
        if len(value) < 3:
            raise ValueError("Username must be at least 3 characters")
        return value

    @field_validator("password")
    @classmethod
    def password_strong(cls, value: str) -> str:
        # bcrypt ignores everything after 72 bytes, and accented letters or emoji use several bytes each.
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Password is too long (maximum 72 bytes)")
        if "\0" in value:
            raise ValueError("Password contains an invalid character")
        if not any(c.isalpha() for c in value) or not any(c.isdigit() for c in value):
            raise ValueError("Password must contain at least one letter and one number")
        return value


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    """Public user data. Deliberately has no password field."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    username: str


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---------- Tasks ----------

MAX_DESCRIPTION = 10_000


def _clean_title(value: Optional[str]) -> Optional[str]:
    if value is None:
        return value
    value = value.strip()
    if not value:
        raise ValueError("Title cannot be empty")
    return value


class TaskCreate(BaseModel):
    title: str = Field(max_length=200)
    description: Optional[str] = Field(default="", max_length=MAX_DESCRIPTION)
    priority: Priority = Priority.medium
    status: Status = Status.todo
    due_date: Optional[date] = None

    _title = field_validator("title")(_clean_title)


class TaskUpdate(BaseModel):
    """All fields optional: only the fields sent are changed."""
    title: Optional[str] = Field(default=None, max_length=200)
    description: Optional[str] = Field(default=None, max_length=MAX_DESCRIPTION)
    priority: Optional[Priority] = None
    status: Optional[Status] = None
    due_date: Optional[date] = None

    _title = field_validator("title")(_clean_title)


class TaskOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: Optional[str]
    priority: Priority
    status: Status
    due_date: Optional[date]
    created_at: datetime
    updated_at: datetime
    owner_id: int


class Stats(BaseModel):
    total: int
    pending: int
    in_progress: int
    completed: int

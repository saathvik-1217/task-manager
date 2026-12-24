"""Register, login and current-user endpoints."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from auth import create_access_token, get_current_user, hash_password, verify_password
from database import get_db
from models import User
from schemas import Token, UserCreate, UserLogin, UserOut

router = APIRouter(prefix="/auth", tags=["auth"])

# Checked when the email is unknown, so that login takes as long as for a real user.
DUMMY_HASH = hash_password("no-such-user")


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(data: UserCreate, db: Session = Depends(get_db)):
    email = data.email.lower()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status.HTTP_409_CONFLICT, "Email is already registered")
    username_key = data.username.casefold()
    if db.query(User).filter(User.username_key == username_key).first():
        raise HTTPException(status.HTTP_409_CONFLICT, "Username is already taken")

    user = User(
        email=email,
        username=data.username,
        username_key=username_key,
        hashed_password=hash_password(data.password),
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:  # someone else registered it after the checks above
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Email or username is already registered")
    db.refresh(user)
    return user


@router.post("/login", response_model=Token)
def login(data: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email.lower()).first()
    # Same message and same work for unknown email and wrong password, so attackers can't probe emails.
    password_ok = verify_password(data.password, user.hashed_password if user else DUMMY_HASH)
    if user is None or not password_ok:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password")
    return Token(access_token=create_access_token(user.id), user=user)


@router.get("/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)):
    return current_user

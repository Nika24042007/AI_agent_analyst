import os
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field

from src.db import get_db

router = APIRouter(prefix="/api/auth", tags=["auth"])
security = HTTPBearer()

JWT_SECRET = os.getenv("JWT_SECRET_KEY", "dev-secret")


class Credentials(BaseModel):
    username: str = Field(min_length=1, max_length=50)
    password: str = Field(min_length=1, max_length=72)


def create_token(user_id: int) -> str:
    return jwt.encode(
        {
            "sub": str(user_id),
            "exp": datetime.now(timezone.utc) + timedelta(days=7),
        },
        JWT_SECRET,
        algorithm="HS256",
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db=Depends(get_db),
):
    try:
        payload = jwt.decode(
            credentials.credentials,
            JWT_SECRET,
            algorithms=["HS256"],
        )
        user_id = int(payload["sub"])
    except (jwt.InvalidTokenError, KeyError, ValueError):
        raise HTTPException(status_code=401, detail="Неверный токен")

    user = db.execute(
        "SELECT id, username FROM users WHERE id = ?",
        (user_id,),
    ).fetchone()

    if user is None:
        raise HTTPException(status_code=401, detail="Пользователь не найден")

    return user


@router.post("/register")
def register(data: Credentials, db=Depends(get_db)):
    password_hash = bcrypt.hashpw(
        data.password.encode(),
        bcrypt.gensalt(),
    ).decode()

    try:
        cursor = db.execute(
            "INSERT INTO users (username, password) VALUES (?, ?)",
            (data.username, password_hash),
        )
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Такой username уже существует",
        )

    return {
        "access_token": create_token(cursor.lastrowid),
        "token_type": "bearer",
    }


@router.post("/login")
def login(data: Credentials, db=Depends(get_db)):
    user = db.execute(
        "SELECT * FROM users WHERE username = ?",
        (data.username,),
    ).fetchone()

    if user is None or not bcrypt.checkpw(
        data.password.encode(),
        user["password"].encode(),
    ):
        raise HTTPException(
            status_code=401,
            detail="Неверный username или пароль",
        )

    return {
        "access_token": create_token(user["id"]),
        "token_type": "bearer",
    }

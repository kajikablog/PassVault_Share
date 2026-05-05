"""
認証ルーター: セットアップ・ログイン・ログアウト・パスワードリセット。
"""
import smtplib
import uuid
from datetime import datetime, timedelta, timezone
from email.mime.text import MIMEText
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel

from auth import create_jwt, get_current_user, hash_password, verify_password
from config import AppConfig, SmtpConfig, load_config, save_config
from database import (
    create_tables,
    derive_key,
    generate_salt_b64,
    get_db_key,
    init_engine,
    rekey_database,
)

router = APIRouter()


# ──────────────────────────────────────────────
# Schemas
# ──────────────────────────────────────────────

class SetupRequest(BaseModel):
    master_password: str
    email: str
    db_path: str
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_use_tls: bool = True


class LoginRequest(BaseModel):
    password: str


class ResetConfirmRequest(BaseModel):
    token: str
    new_password: str


# ──────────────────────────────────────────────
# Endpoints
# ──────────────────────────────────────────────

@router.get("/setup-status")
def setup_status():
    config = load_config()
    return {"is_setup_done": config.is_setup_done}


@router.post("/setup", status_code=status.HTTP_201_CREATED)
def setup(req: SetupRequest):
    config = load_config()
    if config.is_setup_done:
        raise HTTPException(status_code=400, detail="Already set up")

    if len(req.master_password) < 4:
        raise HTTPException(status_code=422, detail="Password must be at least 4 characters")

    salt_b64 = generate_salt_b64()
    key_hex = derive_key(req.master_password, salt_b64)

    new_config = AppConfig(
        is_setup_done=True,
        db_path=req.db_path,
        db_key_salt=salt_b64,
        master_password_hash=hash_password(req.master_password),
        email=req.email,
        smtp=SmtpConfig(
            host=req.smtp_host,
            port=req.smtp_port,
            username=req.smtp_username,
            password=req.smtp_password,
            use_tls=req.smtp_use_tls,
        ),
    )

    # DB の初期化が成功してから設定を保存する（途中失敗時の不整合を防ぐ）
    init_engine(req.db_path, key_hex)
    create_tables()
    save_config(new_config)

    return {"message": "Setup complete"}


@router.post("/login")
def login(req: LoginRequest, response: Response):
    config = load_config()
    if not config.is_setup_done:
        raise HTTPException(status_code=400, detail="Not set up yet")

    if not verify_password(req.password, config.master_password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid password")

    # DB が未初期化の場合（サーバー再起動後）は接続を確立する
    if get_db_key() == "":
        key_hex = derive_key(req.password, config.db_key_salt)
        init_engine(config.db_path, key_hex)
        create_tables()

    token = create_jwt({"sub": "passvault_user"})
    response.set_cookie(
        key="access_token",
        value=token,
        httponly=True,
        samesite="strict",
        max_age=86400,
    )
    return {"message": "Login successful"}


@router.post("/logout")
def logout(response: Response, _=Depends(get_current_user)):
    response.delete_cookie("access_token")
    return {"message": "Logged out"}


@router.get("/me")
def me(_=Depends(get_current_user)):
    return {"authenticated": True}


@router.post("/reset-request")
def reset_request():
    config = load_config()
    if not config.is_setup_done:
        raise HTTPException(status_code=400, detail="Not set up yet")

    token = str(uuid.uuid4())
    expires = (datetime.now(timezone.utc) + timedelta(hours=1)).isoformat()

    config.reset_token = token
    config.reset_token_expires = expires
    save_config(config)

    _send_reset_email(config, token)
    return {"message": "Reset email sent"}


@router.post("/reset-confirm")
def reset_confirm(req: ResetConfirmRequest):
    config = load_config()

    if not config.reset_token or config.reset_token != req.token:
        raise HTTPException(status_code=400, detail="Invalid token")

    expires = datetime.fromisoformat(config.reset_token_expires)
    if datetime.now(timezone.utc) > expires:
        raise HTTPException(status_code=400, detail="Token expired")

    if len(req.new_password) < 4:
        raise HTTPException(status_code=422, detail="Password must be at least 4 characters")

    new_salt = generate_salt_b64()
    new_key_hex = derive_key(req.new_password, new_salt)

    # DB の暗号化キーを変更
    if get_db_key():
        rekey_database(new_key_hex)
        init_engine(config.db_path, new_key_hex)

    config.master_password_hash = hash_password(req.new_password)
    config.db_key_salt = new_salt
    config.reset_token = None
    config.reset_token_expires = None
    save_config(config)

    return {"message": "Password reset successful"}


# ──────────────────────────────────────────────
# Helper
# ──────────────────────────────────────────────

def _send_reset_email(config: AppConfig, token: str) -> None:
    smtp = config.smtp
    reset_url = f"http://localhost:9001/reset-password?token={token}"
    body = f"パスワードリセットリンク:\n\n{reset_url}\n\n有効期限: 1時間"

    msg = MIMEText(body, "plain", "utf-8")
    msg["Subject"] = "PassVault パスワードリセット"
    msg["From"] = smtp.username
    msg["To"] = config.email

    try:
        if smtp.use_tls:
            server = smtplib.SMTP(smtp.host, smtp.port)
            server.starttls()
        else:
            server = smtplib.SMTP(smtp.host, smtp.port)
        server.login(smtp.username, smtp.password)
        server.sendmail(smtp.username, [config.email], msg.as_string())
        server.quit()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to send email: {e}")

"""
設定管理ルーター: DBパス変更・SMTP設定・マスターパスワード変更。
"""
import shutil
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from auth import get_current_user, hash_password, verify_password
from config import LOCATION_FILE, SmtpConfig, get_config_dir, get_config_path, load_config, save_config
from database import derive_key, generate_salt_b64, get_db_key, init_engine, rekey_database

router = APIRouter()


# ──────────────────────────────────────────────
# Schemas
# ──────────────────────────────────────────────

class SmtpInfo(BaseModel):
    host: str
    port: int
    username: str
    use_tls: bool


class SmtpUpdateRequest(BaseModel):
    email: str = ""
    host: str
    port: int = 587
    username: str
    password: str
    use_tls: bool = True


class DbPathUpdateRequest(BaseModel):
    new_db_path: str


class MasterPasswordUpdateRequest(BaseModel):
    current_password: str
    new_password: str


class ConfigDirUpdateRequest(BaseModel):
    config_dir: str


class SettingsResponse(BaseModel):
    email: str
    db_path: str
    config_dir: str
    smtp: SmtpInfo


# ──────────────────────────────────────────────
# Endpoints
# ──────────────────────────────────────────────

@router.get("", response_model=SettingsResponse)
def get_settings(_=Depends(get_current_user)):
    config = load_config()
    return SettingsResponse(
        email=config.email,
        db_path=config.db_path,
        config_dir=get_config_dir(),
        smtp=SmtpInfo(
            host=config.smtp.host,
            port=config.smtp.port,
            username=config.smtp.username,
            use_tls=config.smtp.use_tls,
        ),
    )


@router.get("/config-dir")
def get_config_dir_endpoint(_=Depends(get_current_user)):
    return {"config_dir": get_config_dir()}


@router.put("/config-dir")
def update_config_dir(req: ConfigDirUpdateRequest, _=Depends(get_current_user)):
    new_dir = Path(req.config_dir.strip())
    if not new_dir.is_absolute():
        raise HTTPException(status_code=400, detail="絶対パスで指定してください")

    current_config_path = get_config_path()
    new_config_path = new_dir / "config.json"

    if new_config_path == current_config_path:
        return {"message": "変更なし", "config_dir": str(new_dir)}

    new_dir.mkdir(parents=True, exist_ok=True)

    # 既存の config.json を新フォルダにコピー
    if current_config_path.exists():
        shutil.copy2(str(current_config_path), str(new_config_path))
        try:
            import stat
            import os
            os.chmod(new_config_path, stat.S_IRUSR | stat.S_IWUSR)
        except Exception:
            pass

    # config_location.txt を新パスで更新
    LOCATION_FILE.write_text(str(new_dir), encoding="utf-8")

    # 古い config.json を削除
    if current_config_path.exists() and current_config_path != new_config_path:
        try:
            current_config_path.unlink()
        except Exception:
            pass

    return {"message": "設定保管庫を変更しました", "config_dir": str(new_dir)}


@router.put("/db-path")
def update_db_path(req: DbPathUpdateRequest, _=Depends(get_current_user)):
    config = load_config()
    old_path = Path(config.db_path)
    new_path = Path(req.new_db_path)

    if not old_path.exists():
        raise HTTPException(status_code=400, detail="Current DB file not found")
    if new_path.exists():
        raise HTTPException(status_code=400, detail="New path already exists")

    new_path.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(str(old_path), str(new_path))

    config.db_path = str(new_path)
    save_config(config)

    # エンジンを新しいパスで再初期化
    init_engine(str(new_path), get_db_key())

    return {"message": "DB path updated", "db_path": str(new_path)}


@router.put("/smtp")
def update_smtp(req: SmtpUpdateRequest, _=Depends(get_current_user)):
    config = load_config()
    if req.email:
        config.email = req.email
    config.smtp = SmtpConfig(
        host=req.host,
        port=req.port,
        username=req.username,
        password=req.password,
        use_tls=req.use_tls,
    )
    save_config(config)
    return {"message": "SMTP settings updated"}


@router.put("/master-password")
def update_master_password(req: MasterPasswordUpdateRequest, _=Depends(get_current_user)):
    config = load_config()

    if not verify_password(req.current_password, config.master_password_hash):
        raise HTTPException(status_code=401, detail="Current password is incorrect")

    if len(req.new_password) < 4:
        raise HTTPException(status_code=422, detail="Password must be at least 4 characters")

    new_salt = generate_salt_b64()
    new_key_hex = derive_key(req.new_password, new_salt)

    if get_db_key():
        rekey_database(new_key_hex)
        init_engine(config.db_path, new_key_hex)

    config.master_password_hash = hash_password(req.new_password)
    config.db_key_salt = new_salt
    save_config(config)

    return {"message": "Master password updated"}


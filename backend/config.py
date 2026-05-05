"""
config.json の読み書きを管理するモジュール。

設定ファイルの場所は config_location.txt で指定する（ポインターファイル方式）。
config_location.txt が存在しない場合は %APPDATA%\PassVault\ をデフォルトとして使用する。
"""
import json
import os
from pathlib import Path
from typing import Optional
from pydantic import BaseModel

_BACKEND_DIR = Path(__file__).parent
LOCATION_FILE = _BACKEND_DIR / "config_location.txt"
_DEFAULT_CONFIG_DIR = Path(os.environ.get("APPDATA", Path.home())) / "PassVault"


def get_config_path() -> Path:
    """設定ファイル (config.json) の絶対パスを返す。"""
    if LOCATION_FILE.exists():
        config_dir = Path(LOCATION_FILE.read_text(encoding="utf-8").strip())
    else:
        config_dir = _DEFAULT_CONFIG_DIR
    config_dir.mkdir(parents=True, exist_ok=True)
    return config_dir / "config.json"


def get_config_dir() -> str:
    """現在の設定保管庫フォルダのパスを返す。"""
    if LOCATION_FILE.exists():
        return LOCATION_FILE.read_text(encoding="utf-8").strip()
    return str(_DEFAULT_CONFIG_DIR)


class SmtpConfig(BaseModel):
    host: str = ""
    port: int = 587
    username: str = ""
    password: str = ""
    use_tls: bool = True


class AppConfig(BaseModel):
    is_setup_done: bool = False
    db_path: str = ""
    db_key_salt: str = ""
    master_password_hash: str = ""
    email: str = ""
    smtp: SmtpConfig = SmtpConfig()
    reset_token: Optional[str] = None
    reset_token_expires: Optional[str] = None


def load_config() -> AppConfig:
    config_path = get_config_path()
    if not config_path.exists():
        return AppConfig()
    with open(config_path, "r", encoding="utf-8") as f:
        data = json.load(f)
    return AppConfig(**data)


def save_config(config: AppConfig) -> None:
    config_path = get_config_path()
    with open(config_path, "w", encoding="utf-8") as f:
        json.dump(config.model_dump(), f, ensure_ascii=False, indent=2)
    # Windowsでファイル権限を所有者のみに絞る
    try:
        import stat
        os.chmod(config_path, stat.S_IRUSR | stat.S_IWUSR)
    except Exception:
        pass

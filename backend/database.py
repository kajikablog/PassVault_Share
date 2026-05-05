"""
SQLCipher 暗号化 DB への接続とテーブル定義を管理するモジュール。
"""
import base64
import os
from pathlib import Path

from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, DeclarativeBase

from config import load_config, save_config


class Base(DeclarativeBase):
    pass


_engine = None
_SessionLocal = None
_db_key: str = ""


def derive_key(password: str, salt_b64: str) -> str:
    """マスターパスワードと salt から SQLCipher 鍵を導出する。"""
    salt = base64.b64decode(salt_b64)
    kdf = PBKDF2HMAC(
        algorithm=hashes.SHA256(),
        length=32,
        salt=salt,
        iterations=260000,
    )
    key_bytes = kdf.derive(password.encode("utf-8"))
    return key_bytes.hex()


def generate_salt_b64() -> str:
    """新しい salt を生成して base64 で返す。"""
    return base64.b64encode(os.urandom(32)).decode("utf-8")


def init_engine(db_path: str, key_hex: str) -> None:
    """SQLCipher エンジンを初期化する。"""
    global _engine, _SessionLocal, _db_key
    _db_key = key_hex

    Path(db_path).parent.mkdir(parents=True, exist_ok=True)

    # sqlcipher3.dbapi2 を直接使い x'hex' 形式でキーを設定する。
    # SQLAlchemy の pysqlcipher URL 形式はパスフレーズ形式になるため使わない。
    import sqlcipher3.dbapi2 as _sqlcipher  # noqa: F401

    _db_path_for_closure = db_path
    _key_hex_for_closure = key_hex

    def _creator():
        conn = _sqlcipher.connect(_db_path_for_closure)
        conn.execute(f"PRAGMA key=\"x'{_key_hex_for_closure}'\"")
        conn.execute("PRAGMA foreign_keys=ON")
        return conn

    _engine = create_engine(
        "sqlite://",
        creator=_creator,
        connect_args={"check_same_thread": False},
    )

    _SessionLocal = sessionmaker(bind=_engine, autocommit=False, autoflush=False)


def get_engine():
    return _engine


def get_db_key() -> str:
    return _db_key


def create_tables() -> None:
    """全テーブルを作成する。"""
    from models import VaultItem, VaultItemCustomField, CustomFieldLabelHistory, ApiKey, Tag  # noqa: F401
    Base.metadata.create_all(bind=_engine)
    _seed_label_history()


def _seed_label_history() -> None:
    """初期ラベル履歴をシードする。"""
    from models import CustomFieldLabelHistory
    with _SessionLocal() as session:
        for label in ["アカウント名"]:
            exists = session.query(CustomFieldLabelHistory).filter_by(label=label).first()
            if not exists:
                session.add(CustomFieldLabelHistory(label=label, use_count=1))
        session.commit()


def get_session():
    """DB セッションを取得する依存関数。"""
    with _SessionLocal() as session:
        yield session


def rekey_database(new_key_hex: str) -> None:
    """SQLCipher の PRAGMA rekey で暗号化キーを変更する。"""
    global _db_key
    # SQLAlchemy の pysqlcipher ダイアレクトは PRAGMA key='hex_string' (パスフレーズ形式) で接続するため、
    # rekey も同じパスフレーズ形式で行う。
    raw_conn = _engine.raw_connection()
    try:
        raw_conn.execute(f"PRAGMA rekey='{new_key_hex}'")
        raw_conn.commit()
    finally:
        raw_conn.close()
    _engine.dispose()  # 古い接続をすべて破棄
    _db_key = new_key_hex


def init_db_from_config(master_password: str) -> None:
    """config.json を読み込んで DB を初期化する。起動時に呼ぶ。"""
    config = load_config()
    if not config.is_setup_done:
        return
    key_hex = derive_key(master_password, config.db_key_salt)
    init_engine(config.db_path, key_hex)
    create_tables()

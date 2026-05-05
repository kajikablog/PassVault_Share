"""
DB暗号化キー復旧スクリプト。

パスワード変更後にDBアイテムが空になった場合に使用する。
変更前パスワードでDBを開き、現在の設定ファイルのキーに再暗号化する。

使用方法:
  uv run python recover_db_key.py
"""
import base64
import getpass
import json
import sys
from pathlib import Path

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC

# パスワード変更前の旧 salt（初回セットアップ時に生成されたもの）
OLD_SALT = "S088ZufLYb5aL2ZnSP7Ha3ADRRtyPswfw1AyFMUOHrI="


def derive_key(password: str, salt_b64: str) -> str:
    salt = base64.b64decode(salt_b64)
    kdf = PBKDF2HMAC(
        algorithm=hashes.SHA256(),
        length=32,
        salt=salt,
        iterations=260000,
    )
    return kdf.derive(password.encode("utf-8")).hex()


def load_config() -> dict:
    backend_dir = Path(__file__).parent
    location_file = backend_dir / "config_location.txt"
    if location_file.exists():
        config_dir = Path(location_file.read_text(encoding="utf-8").strip())
    else:
        import os
        config_dir = Path(os.environ.get("APPDATA", Path.home())) / "PassVault"
    config_path = config_dir / "config.json"
    with open(config_path, "r", encoding="utf-8") as f:
        return json.load(f)


def main():
    print("=== PassVault DB キー復旧スクリプト ===\n")

    config = load_config()
    db_path = config["db_path"]
    new_salt = config["db_key_salt"]

    print(f"DB パス   : {db_path}")
    print(f"旧 salt   : {OLD_SALT}")
    print(f"新 salt   : {new_salt}")
    print()

    old_password = getpass.getpass("パスワード変更前のマスターパスワードを入力: ")
    new_password = getpass.getpass("現在（変更後）のマスターパスワードを入力: ")

    old_key_hex = derive_key(old_password, OLD_SALT)
    new_key_hex = derive_key(new_password, new_salt)

    # 試行するキー形式の組み合わせ（DB が現在どの形式で暗号化されているか全網羅）
    candidates = [
        ("旧PW/旧salt + パスフレーズ形式 [最も可能性高]", old_key_hex, f"PRAGMA key='{old_key_hex}'"),
        ("旧PW/旧salt + raw hex形式",                    old_key_hex, f"PRAGMA key=\"x'{old_key_hex}'\""),
        ("新PW/新salt + パスフレーズ形式",               new_key_hex, f"PRAGMA key='{new_key_hex}'"),
        ("新PW/新salt + raw hex形式",                    new_key_hex, f"PRAGMA key=\"x'{new_key_hex}'\""),
    ]

    try:
        from sqlcipher3 import dbapi2 as sqlcipher  # type: ignore
    except ImportError:
        print("エラー: sqlcipher3 がインストールされていません。")
        sys.exit(1)

    conn = None
    working_key_hex = None

    print("\nDB に接続できるキー形式を探索中...")
    for label, key_hex, key_pragma in candidates:
        try:
            c = sqlcipher.connect(db_path)
            c.execute(key_pragma)
            row = c.execute("SELECT count(*) FROM sqlite_master;").fetchone()
            item_row = c.execute("SELECT count(*) FROM vault_items;").fetchone()
            print(f"  ✓ 成功 [{label}]")
            print(f"    vault_items 件数: {item_row[0]}")
            conn = c
            working_key_hex = key_hex
            break
        except Exception as e:
            print(f"  ✗ 失敗 [{label}]: {e}")
            try:
                c.close()
            except Exception:
                pass

    if conn is None:
        print("\nいずれのキー形式でも DB を開けませんでした。")
        print("パスワードを確認して再試行してください。")
        sys.exit(1)

    # 現在のキーと新パスワードのキーが同じなら rekey 不要
    if working_key_hex == new_key_hex:
        conn.close()
        print("\n既に新パスワードのキーで暗号化されています。rekey 不要。")
        print("アプリでログインし直すとデータが表示されるはずです。")
        return

    # --- 新パスワード/新saltのキー（パスフレーズ形式）に rekey ---
    print(f"\n新パスワード/新saltのキーに再暗号化中...")
    try:
        conn.execute(f"PRAGMA rekey='{new_key_hex}'")
        conn.close()
        print("  再暗号化完了。")
    except Exception as e:
        print(f"  再暗号化失敗: {e}")
        try:
            conn.close()
        except Exception:
            pass
        sys.exit(1)

    # --- 確認 ---
    print("\n新キーで DB 接続を確認中...")
    try:
        conn2 = sqlcipher.connect(db_path)
        conn2.execute(f"PRAGMA key='{new_key_hex}'")
        item_row2 = conn2.execute("SELECT count(*) FROM vault_items;").fetchone()
        conn2.close()
        print(f"  確認成功（vault_items 件数: {item_row2[0]}）")
        print()
        print("復旧完了！アプリに現在のパスワードでログインするとデータが表示されます。")
    except Exception as e:
        print(f"  新キーでの確認失敗: {e}")
        sys.exit(1)


if __name__ == "__main__":
    main()

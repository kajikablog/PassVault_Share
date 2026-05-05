# PassVault

個人向けローカルパスワード管理Webアプリです。  
Windows Service として常時起動し、ブラウザから `http://localhost:9001` でアクセスします。

---

## 主な機能

- パスワードアイテムの登録・閲覧・編集・削除
- カスタムフィールド（任意の項目を自由に追加）
- タグによる分類・絞り込み
- キーワード検索・ソート
- APIキー認証（curl 等からの外部アクセス）
- マスターパスワード変更・SMTP設定・DBパス変更（設定画面）
- パスワードリセット（メール送信）

---

## 動作環境

- Windows 10 / 11 (64bit)
- [uv](https://docs.astral.sh/uv/) — Python パッケージマネージャー
- [Node.js](https://nodejs.org/) — フロントエンドのビルドに必要

---

## インストール手順

### 1. uv のインストール

PowerShell を開いて以下を実行します。

```powershell
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
```

インストール後、新しいターミナルを開いて確認します。

```powershell
uv --version
```

### 2. Python 依存パッケージのインストール

PassVault フォルダを任意の場所に配置し、`backend` フォルダ内で以下を実行します。

```powershell
cd PassVault\backend
uv sync
```

`.venv` フォルダが自動作成されます。

### 3. フロントエンドのビルド

`frontend` フォルダ内で依存パッケージをインストールし、ビルドします。

```powershell
cd PassVault\frontend
npm install
```

その後、`batch\build.bat` を実行してビルド成果物を `backend\static\` に配置します。

```cmd
PassVault\batch\build.bat
```

### 4. Windows サービスとして登録

**管理者権限**で PowerShell またはコマンドプロンプトを開き、以下を実行します。

```cmd
PassVault\batch\install-service.bat
```

> `nssm.exe` は `batch` フォルダに同梱されているため、別途インストールは不要です。  
> 管理者権限なしで実行するとサービスの登録に失敗します。

### 5. 動作確認

ブラウザで以下にアクセスします。

```
http://localhost:9001
```

初回アクセス時はセットアップ画面が表示されます。

---

## 初回セットアップ

1. **マスターパスワード** を設定します（このパスワードがDBの暗号化鍵になります）
2. **データベース保存先** のフォルダパスを指定します（例: `C:\Users\username\Vault\passvault`）
3. **メールアドレス** を入力します（パスワードリセット通知先）
4. 「セットアップ完了」ボタンを押すとログイン画面に移動します

> マスターパスワードを忘れると **データを復元できません**。必ず安全な場所に控えてください。

---

## 日常的な操作

| 操作 | コマンド / 方法 |
|---|---|
| サービス起動 | `batch\start.bat` を実行（サービス登録後は OS 起動時に自動起動） |
| サービス停止 | `batch\stop.bat` を実行 |
| ブラウザアクセス | `http://localhost:9001` |

---

## アンインストール

**管理者権限**でコマンドプロンプトを開き、以下を実行します。

```cmd
PassVault\batch\uninstall-service.bat
```

その後、PassVault フォルダごと削除してください。  
データベースファイルは `config.json` の `db_path` に指定したフォルダにあります。必要に応じて手動で削除してください。

---

## フォルダ構成

```
PassVault/
├── README.md
├── backend/                ← FastAPI サーバー
│   ├── main.py
│   ├── routers/
│   ├── config.json         ← 実行時に自動生成（設定・鍵情報を含む）
│   └── static/             ← build.bat 実行後に生成されるビルド成果物
├── frontend/               ← React + TypeScript (Vite)
│   ├── src/
│   └── package.json
├── batch/                  ← 操作用バッチファイル
│   ├── nssm.exe            ← Windows Service 管理ツール（同梱）
│   ├── build.bat           ← フロントエンドビルド＆配置
│   ├── install-service.bat ← サービス登録（管理者権限必要）
│   ├── uninstall-service.bat
│   ├── start.bat
│   └── stop.bat
└── docs/                   ← 設計書
```

---

## APIキー認証

curl やスクリプトから PassVault の Vault API を操作できます。

### APIキーの発行

ブラウザでログイン後、**設定モーダル → APIキータブ** から生成します。  
平文キーは生成時の1回のみ表示されます。必ずコピーして保管してください。

キーの形式: `pvk_<32文字のランダム英数字>`

### スコープ

| スコープ | 許可される操作 |
|---|---|
| `read` | 一覧・詳細の取得のみ |
| `write` | 登録・更新・削除を含むすべての操作 |

### 使用方法

`Authorization: Bearer <APIキー>` ヘッダーを付けてリクエストします。

```bash
# アイテム一覧の取得
curl -H "Authorization: Bearer pvk_xxxx..." http://localhost:9001/api/vault/items

# アイテムの登録
curl -X POST http://localhost:9001/api/vault/items \
  -H "Authorization: Bearer pvk_xxxx..." \
  -H "Content-Type: application/json" \
  -d '{"name":"GitHub","url":"https://github.com","password":"mysecret","tags":["仕事"]}'

# アイテムの更新
curl -X PUT http://localhost:9001/api/vault/items/{id} \
  -H "Authorization: Bearer pvk_xxxx..." \
  -H "Content-Type: application/json" \
  -d '{"name":"GitHub","url":"https://github.com","password":"newpassword","tags":["仕事"]}'

# アイテムの削除
curl -X DELETE http://localhost:9001/api/vault/items/{id} \
  -H "Authorization: Bearer pvk_xxxx..."
```

### 主なエンドポイント

| メソッド | パス | スコープ | 説明 |
|---|---|---|---|
| `GET` | `/api/vault/items` | read | アイテム一覧（`?q=検索語&tag=タグ名` でフィルタ） |
| `GET` | `/api/vault/items/{id}` | read | アイテム詳細 |
| `POST` | `/api/vault/items` | write | アイテム登録 |
| `PUT` | `/api/vault/items/{id}` | write | アイテム更新 |
| `DELETE` | `/api/vault/items/{id}` | write | アイテム削除 |

---

## セキュリティに関する注意

- データはローカルのみに保存されます。外部サーバーへの送信は行いません。
- データベースは SQLCipher で暗号化されています。
- サーバーはすべてのネットワークインターフェース（`0.0.0.0:9001`）でリッスンします。**同一 LAN 内の他の端末からもアクセス可能**です。インターネットへの公開は行わないでください。
- `backend\config.json` にはパスワードハッシュや鍵情報が含まれます。第三者と共有しないでください。

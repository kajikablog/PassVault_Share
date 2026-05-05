from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pathlib import Path

from routers import auth, vault, settings as settings_router
from routers import api_keys as api_keys_router
from routers import tags as tags_router

app = FastAPI(title="PassVault")

app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(api_keys_router.router, prefix="/api/auth/api-keys", tags=["api-keys"])
app.include_router(vault.router, prefix="/api/vault", tags=["vault"])
app.include_router(tags_router.router, prefix="/api/vault/tags", tags=["tags"])
app.include_router(settings_router.router, prefix="/api/settings", tags=["settings"])


@app.get("/api/health")
def health():
    return {"status": "ok"}


STATIC_DIR = Path(__file__).parent / "static"

if (STATIC_DIR / "assets").exists():
    app.mount("/assets", StaticFiles(directory=STATIC_DIR / "assets"), name="assets")


@app.get("/{full_path:path}")
async def serve_spa(full_path: str):
    f = STATIC_DIR / full_path
    return FileResponse(str(f) if f.is_file() else str(STATIC_DIR / "index.html"))

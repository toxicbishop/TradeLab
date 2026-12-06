import os
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

try:
    from .main import app as api_app
except ImportError:
    from main import app as api_app

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST_DIR = os.path.join(BASE_DIR, "dist")
DIST_ROOT = os.path.abspath(DIST_DIR)

app = FastAPI(title="TradeLab")
app.mount("/api", api_app)

assets_dir = os.path.join(DIST_DIR, "assets")
if os.path.isdir(assets_dir):
    app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")


@app.get("/{full_path:path}")
def serve_spa(full_path: str):
    if full_path:
        candidate = os.path.abspath(os.path.join(DIST_ROOT, full_path))
        if candidate.startswith(DIST_ROOT + os.sep) and os.path.isfile(candidate):
            return FileResponse(candidate)
    index_file = os.path.join(DIST_ROOT, "index.html")
    if os.path.isfile(index_file):
        return FileResponse(index_file)
    raise HTTPException(status_code=404, detail="Frontend build not found")

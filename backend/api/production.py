"""Serve the built browser client and the API from one origin."""

from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from backend.api.app import app
from backend.config import ROOT_DIR

PUBLIC = ROOT_DIR / "public"


@app.get("/cases", include_in_schema=False)
@app.get("/cases/", include_in_schema=False)
def cases():
    return FileResponse(PUBLIC / "cases.html")


@app.get("/new-case", include_in_schema=False)
def new_case():
    return FileResponse(PUBLIC / "new-case.html")


@app.get("/cases/{case_id}", include_in_schema=False)
def workspace(case_id: str):
    return FileResponse(PUBLIC / "case.html")


app.mount("/", StaticFiles(directory=PUBLIC, html=True))

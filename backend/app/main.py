"""FastAPI entry point. Routers stay thin; logic lives in separate modules."""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import circuit, hdl, health, ic, parse
from app.config import APP_NAME, APP_VERSION, CORS_ORIGINS

app = FastAPI(title=f"{APP_NAME} API", version=APP_VERSION)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(circuit.router)
app.include_router(parse.router)
app.include_router(hdl.router)
app.include_router(ic.router)

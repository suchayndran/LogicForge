"""Application settings. Values can be overridden with environment variables."""
import os

APP_NAME = "LogicForge"
APP_VERSION = "0.1.0"
# Origins allowed to call the API from a browser (the Vite dev server by default).
CORS_ORIGINS = os.getenv("LOGICFORGE_CORS", "http://localhost:5173").split(",")

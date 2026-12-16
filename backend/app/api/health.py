"""Health and version endpoints."""
import shutil

from fastapi import APIRouter

from app.config import APP_NAME, APP_VERSION

router = APIRouter(prefix="/api", tags=["system"])


@router.get("/health")
def health() -> dict[str, object]:
    """Report that the API is up and whether Icarus Verilog is installed."""
    return {
        "status": "ok",
        "name": APP_NAME,
        "version": APP_VERSION,
        # Later stages need these tools for simulation.
        "iverilog_available": shutil.which("iverilog") is not None,
        "vvp_available": shutil.which("vvp") is not None,
    }

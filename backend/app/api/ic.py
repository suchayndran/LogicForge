"""IC library endpoints."""
from fastapi import APIRouter, HTTPException

from app.core.ic_library import IC_LIBRARY, IcDefinition

router = APIRouter(prefix="/api", tags=["ic"])


@router.get("/ic-library", response_model=list[IcDefinition])
def list_ics() -> list[IcDefinition]:
    return list(IC_LIBRARY.values())


@router.get("/ic-library/{part}", response_model=IcDefinition)
def get_one(part: str) -> IcDefinition:
    if part not in IC_LIBRARY:
        raise HTTPException(status_code=404, detail=f"No chip with part number '{part}'.")
    return IC_LIBRARY[part]

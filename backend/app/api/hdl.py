"""Verilog and testbench generation endpoints. Logic lives in app.core."""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.core.evaluate import CircuitError
from app.core.ir import Circuit
from app.core.testbench_gen import generate_testbench
from app.core.verilog_gen import generate_verilog
from app.core.verilog_names import NameMap

router = APIRouter(prefix="/api", tags=["hdl"])


class HdlFile(BaseModel):
    filename: str
    code: str


def _error(err: Exception) -> HTTPException:
    if isinstance(err, CircuitError):
        return HTTPException(status_code=422, detail=[i.model_dump() for i in err.issues])
    return HTTPException(status_code=422, detail=str(err))


@router.post("/verilog/generate", response_model=HdlFile)
def verilog(circuit: Circuit) -> HdlFile:
    try:
        return HdlFile(filename=f"{NameMap(circuit).module}.v", code=generate_verilog(circuit))
    except ValueError as err:  # CircuitError is a ValueError
        raise _error(err)


@router.post("/testbench/generate", response_model=HdlFile)
def testbench(circuit: Circuit) -> HdlFile:
    try:
        return HdlFile(filename=f"{NameMap(circuit).module}_tb.v", code=generate_testbench(circuit))
    except ValueError as err:
        raise _error(err)

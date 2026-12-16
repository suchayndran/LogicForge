"""Circuit endpoints: validation and truth tables. Logic lives in app.core."""
from fastapi import APIRouter, HTTPException

from app.core.evaluate import CircuitError
from app.core.ir import Circuit, Issue
from app.core.truth_table import TruthTable, generate_truth_table
from app.core.validate import validate_circuit

router = APIRouter(prefix="/api", tags=["circuit"])


@router.post("/circuit/validate")
def validate(circuit: Circuit) -> dict[str, object]:
    issues: list[Issue] = validate_circuit(circuit)
    return {"valid": not issues, "issues": issues}


@router.post("/truth-table", response_model=TruthTable)
def truth_table(circuit: Circuit) -> TruthTable:
    try:
        return generate_truth_table(circuit)
    except CircuitError as err:
        raise HTTPException(status_code=422, detail=[i.model_dump() for i in err.issues])
    except ValueError as err:
        raise HTTPException(status_code=422, detail=str(err))

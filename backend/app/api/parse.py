"""POST /api/parse: Boolean equations in, LF-IR circuit and expression trees out."""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.core.expr_parser import ExprNode, ExpressionError, parse_equations
from app.core.expr_to_ir import equations_to_circuit
from app.core.ir import Circuit

router = APIRouter(prefix="/api", tags=["parse"])


class ParseRequest(BaseModel):
    text: str = Field(max_length=20000)
    name: str = "logicforge"


class ParseResponse(BaseModel):
    circuit: Circuit
    trees: dict[str, ExprNode]


@router.post("/parse", response_model=ParseResponse)
def parse(request: ParseRequest) -> ParseResponse:
    try:
        equations = parse_equations(request.text)
        circuit = equations_to_circuit(equations, request.name)
    except ExpressionError as err:
        raise HTTPException(
            status_code=422,
            detail={"message": err.message, "line": err.line, "column": err.column},
        )
    return ParseResponse(circuit=circuit, trees={eq.output: eq.tree for eq in equations})

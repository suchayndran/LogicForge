"""Complete truth tables. Every combination is computed; nothing is skipped."""
from itertools import product

from pydantic import BaseModel

from app.core.evaluate import evaluate_circuit, evaluation_order, require_valid
from app.core.flatten import flatten
from app.core.ir import Circuit

# 2**20 rows is about a million evaluations; beyond that we refuse rather than truncate.
MAX_INPUTS = 20


class TruthTableRow(BaseModel):
    inputs: list[int]
    outputs: list[int]


class TruthTable(BaseModel):
    input_names: list[str]
    output_names: list[str]
    rows: list[TruthTableRow]


def generate_truth_table(circuit: Circuit) -> TruthTable:
    """Rows are in binary counting order; the first input is the most significant bit."""
    require_valid(circuit)
    circuit = flatten(circuit)[0]
    if len(circuit.inputs) > MAX_INPUTS:
        raise ValueError(
            f"{len(circuit.inputs)} inputs would need 2^{len(circuit.inputs)} rows; "
            f"the limit is {MAX_INPUTS} inputs."
        )
    order = evaluation_order(circuit)
    rows: list[TruthTableRow] = []
    for bits in product((False, True), repeat=len(circuit.inputs)):
        result = evaluate_circuit(circuit, dict(zip(circuit.inputs, bits)), order)
        rows.append(TruthTableRow(
            inputs=[int(b) for b in bits],
            outputs=[int(result[o.name]) for o in circuit.outputs],
        ))
    return TruthTable(
        input_names=list(circuit.inputs),
        output_names=[o.name for o in circuit.outputs],
        rows=rows,
    )

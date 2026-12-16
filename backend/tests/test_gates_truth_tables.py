"""Gate truth tables checked against hand-written literal tables (not computed by the engine)."""
import pytest

from app.core.ir import GateType
from app.core.truth_table import generate_truth_table
from tests.builders import single_gate

# Two-input tables in counting order: (A,B) = 00, 01, 10, 11.
EXPECTED_2_INPUT = {
    GateType.AND:  [0, 0, 0, 1],
    GateType.OR:   [0, 1, 1, 1],
    GateType.NAND: [1, 1, 1, 0],
    GateType.NOR:  [1, 0, 0, 0],
    GateType.XOR:  [0, 1, 1, 0],
    GateType.XNOR: [1, 0, 0, 1],
}


@pytest.mark.parametrize("gate", list(EXPECTED_2_INPUT))
def test_two_input_gate_tables(gate: GateType) -> None:
    table = generate_truth_table(single_gate(gate, ["A", "B"]))
    assert [r.inputs for r in table.rows] == [[0, 0], [0, 1], [1, 0], [1, 1]]
    assert [r.outputs[0] for r in table.rows] == EXPECTED_2_INPUT[gate]


def test_not_gate_table() -> None:
    table = generate_truth_table(single_gate(GateType.NOT, ["A"]))
    assert [(r.inputs, r.outputs) for r in table.rows] == [([0], [1]), ([1], [0])]


def test_buffer_gate_table() -> None:
    table = generate_truth_table(single_gate(GateType.BUFFER, ["A"]))
    assert [(r.inputs, r.outputs) for r in table.rows] == [([0], [0]), ([1], [1])]


def test_three_input_xor_is_odd_parity() -> None:
    table = generate_truth_table(single_gate(GateType.XOR, ["A", "B", "C"]))
    assert [r.outputs[0] for r in table.rows] == [0, 1, 1, 0, 1, 0, 0, 1]


def test_row_counts_are_complete() -> None:
    for n in (2, 3, 4, 8):
        names = [f"I{i}" for i in range(n)]
        assert len(generate_truth_table(single_gate(GateType.AND, names)).rows) == 2 ** n

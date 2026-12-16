"""Multi-gate circuits checked with independent arithmetic or plain Python logic."""
from app.core.ir import Circuit, GateType, Node, Output
from app.core.truth_table import generate_truth_table
from tests.builders import full_adder, half_adder, mux_2to1


def test_half_adder_matches_arithmetic() -> None:
    table = generate_truth_table(half_adder())
    assert table.output_names == ["SUM", "CARRY"]
    for row in table.rows:
        a, b = row.inputs
        total = a + b  # independent: ordinary addition
        assert row.outputs == [total % 2, total // 2]


def test_full_adder_matches_arithmetic() -> None:
    table = generate_truth_table(full_adder())
    assert len(table.rows) == 8
    for row in table.rows:
        a, b, cin = row.inputs
        total = a + b + cin
        assert row.outputs == [total % 2, total // 2]


def test_multiplexer_selects_correct_input() -> None:
    table = generate_truth_table(mux_2to1())
    for row in table.rows:
        a, b, s = row.inputs
        assert row.outputs == [b if s else a]


def test_five_input_expression() -> None:
    # Y = ((A AND B) OR (C XOR D)) AND NOT E
    circuit = Circuit(
        inputs=["A", "B", "C", "D", "E"],
        outputs=[Output(name="Y", source="A3")],
        nodes=[
            Node(id="A1", type=GateType.AND, inputs=["A", "B"]),
            Node(id="X1", type=GateType.XOR, inputs=["C", "D"]),
            Node(id="O1", type=GateType.OR, inputs=["A1", "X1"]),
            Node(id="N1", type=GateType.NOT, inputs=["E"]),
            Node(id="A3", type=GateType.AND, inputs=["O1", "N1"]),
        ],
    )
    table = generate_truth_table(circuit)
    assert len(table.rows) == 32
    for row in table.rows:
        a, b, c, d, e = (bool(v) for v in row.inputs)
        assert row.outputs == [int(((a and b) or (c != d)) and not e)]


def test_multiple_outputs_can_share_a_signal() -> None:
    circuit = Circuit(
        inputs=["A", "B"],
        outputs=[Output(name="P", source="G1"), Output(name="Q", source="G1")],
        nodes=[Node(id="G1", type=GateType.NAND, inputs=["A", "B"])],
    )
    assert [r.outputs for r in generate_truth_table(circuit).rows] == [[1, 1], [1, 1], [1, 1], [0, 0]]

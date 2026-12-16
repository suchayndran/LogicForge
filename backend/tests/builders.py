"""Small helpers that build LF-IR circuits for tests."""
from app.core.ir import Circuit, GateType, Node, Output


def single_gate(gate: GateType, input_names: list[str]) -> Circuit:
    return Circuit(
        inputs=input_names,
        outputs=[Output(name="Y", source="G1")],
        nodes=[Node(id="G1", type=gate, inputs=list(input_names))],
    )


def half_adder() -> Circuit:
    return Circuit(
        inputs=["A", "B"],
        outputs=[Output(name="SUM", source="X1"), Output(name="CARRY", source="A1")],
        nodes=[
            Node(id="X1", type=GateType.XOR, inputs=["A", "B"]),
            Node(id="A1", type=GateType.AND, inputs=["A", "B"]),
        ],
    )


def full_adder() -> Circuit:
    return Circuit(
        inputs=["A", "B", "CIN"],
        outputs=[Output(name="SUM", source="X2"), Output(name="COUT", source="O1")],
        nodes=[
            Node(id="X1", type=GateType.XOR, inputs=["A", "B"]),
            Node(id="X2", type=GateType.XOR, inputs=["X1", "CIN"]),
            Node(id="A1", type=GateType.AND, inputs=["A", "B"]),
            Node(id="A2", type=GateType.AND, inputs=["CIN", "X1"]),
            Node(id="O1", type=GateType.OR, inputs=["A1", "A2"]),
        ],
    )


def mux_2to1() -> Circuit:
    """Y = (A AND NOT S) OR (B AND S)"""
    return Circuit(
        inputs=["A", "B", "S"],
        outputs=[Output(name="Y", source="O1")],
        nodes=[
            Node(id="N1", type=GateType.NOT, inputs=["S"]),
            Node(id="A1", type=GateType.AND, inputs=["A", "N1"]),
            Node(id="A2", type=GateType.AND, inputs=["B", "S"]),
            Node(id="O1", type=GateType.OR, inputs=["A1", "A2"]),
        ],
    )

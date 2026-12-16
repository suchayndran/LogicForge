"""Invalid circuits must be rejected with clear messages."""
import pytest
from fastapi.testclient import TestClient

from app.core.evaluate import CircuitError
from app.core.ir import Circuit, GateType, Node, Output
from app.core.truth_table import MAX_INPUTS, generate_truth_table
from app.core.validate import validate_circuit
from app.main import app
from tests.builders import full_adder, single_gate

client = TestClient(app)


def codes(circuit: Circuit) -> set[str]:
    return {i.code for i in validate_circuit(circuit)}


def test_valid_circuit_has_no_issues() -> None:
    assert validate_circuit(full_adder()) == []


def test_disconnected_gate_input() -> None:
    c = Circuit(inputs=["A"], outputs=[Output(name="Y", source="G1")],
                nodes=[Node(id="G1", type=GateType.AND, inputs=["A", None])])
    assert "disconnected_input" in codes(c)
    with pytest.raises(CircuitError):
        generate_truth_table(c)


def test_disconnected_output() -> None:
    c = Circuit(inputs=["A"], outputs=[Output(name="Y", source=None)])
    assert "disconnected_output" in codes(c)


def test_combinational_loop() -> None:
    c = Circuit(inputs=["A"], outputs=[Output(name="Y", source="G1")], nodes=[
        Node(id="G1", type=GateType.AND, inputs=["A", "G2"]),
        Node(id="G2", type=GateType.NOT, inputs=["G1"]),
    ])
    assert "combinational_loop" in codes(c)


def test_gate_feeding_itself_is_a_loop() -> None:
    c = Circuit(inputs=["A"], outputs=[Output(name="Y", source="G1")],
                nodes=[Node(id="G1", type=GateType.OR, inputs=["A", "G1"])])
    assert "combinational_loop" in codes(c)


def test_unknown_signal() -> None:
    c = Circuit(inputs=["A"], outputs=[Output(name="Y", source="G1")],
                nodes=[Node(id="G1", type=GateType.NOT, inputs=["Z"])])
    assert "unknown_signal" in codes(c)


def test_duplicate_names() -> None:
    c = Circuit(inputs=["A", "A"], outputs=[Output(name="Y", source="A")])
    assert "duplicate_name" in codes(c)


def test_wrong_input_counts() -> None:
    c = Circuit(inputs=["A", "B"], outputs=[Output(name="Y", source="G1")], nodes=[
        Node(id="G1", type=GateType.NOT, inputs=["A", "B"]),
        Node(id="G2", type=GateType.AND, inputs=["A"]),
    ])
    assert "wrong_input_count" in codes(c)


def test_too_many_inputs_is_refused_not_truncated() -> None:
    names = [f"I{i}" for i in range(MAX_INPUTS + 1)]
    with pytest.raises(ValueError):
        generate_truth_table(single_gate(GateType.AND, names))


def test_api_validate_and_truth_table() -> None:
    body = single_gate(GateType.XOR, ["A", "B"]).model_dump(mode="json")
    ok = client.post("/api/circuit/validate", json=body)
    assert ok.status_code == 200 and ok.json()["valid"] is True
    table = client.post("/api/truth-table", json=body)
    assert table.status_code == 200
    assert [r["outputs"] for r in table.json()["rows"]] == [[0], [1], [1], [0]]


def test_api_reports_problems_clearly() -> None:
    bad = {"inputs": ["A"], "outputs": [{"name": "Y", "source": "G1"}],
           "nodes": [{"id": "G1", "type": "AND", "inputs": ["A", None]}]}
    assert client.post("/api/circuit/validate", json=bad).json()["valid"] is False
    assert client.post("/api/truth-table", json=bad).status_code == 422

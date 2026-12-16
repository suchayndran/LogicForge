"""Expression parser tests. Expected values come from plain Python logic or arithmetic."""
import pytest
from fastapi.testclient import TestClient

from app.core.expr_parser import ExpressionError, parse_equations
from app.core.expr_to_ir import parse_to_circuit
from app.core.truth_table import generate_truth_table
from app.core.validate import validate_circuit
from app.main import app

client = TestClient(app)


def check(text: str, expected, input_names: list[str]) -> None:
    """Compare every row of the generated table with a Python function of the inputs."""
    circuit = parse_to_circuit(text)
    assert validate_circuit(circuit) == []
    assert circuit.inputs == input_names
    table = generate_truth_table(circuit)
    assert len(table.rows) == 2 ** len(input_names)
    for row in table.rows:
        values = [bool(v) for v in row.inputs]
        want = expected(*values)
        want = want if isinstance(want, (list, tuple)) else [want]
        assert row.outputs == [int(w) for w in want], (text, row)


def test_keyword_expression_from_the_brief() -> None:
    check("Y = (A AND B) OR (C XOR D)", lambda a, b, c, d: (a and b) or (c != d), list("ABCD"))


def test_symbol_operators() -> None:
    check("Y = (A & B) | (C ^ D)", lambda a, b, c, d: (a and b) or (c != d), list("ABCD"))
    check("Y = ~A & B", lambda a, b: (not a) and b, ["A", "B"])


def test_derived_gates() -> None:
    check("Y = A NAND B", lambda a, b: not (a and b), ["A", "B"])
    check("Y = A NOR B", lambda a, b: not (a or b), ["A", "B"])
    check("Y = A XNOR B", lambda a, b: a == b, ["A", "B"])


def test_keywords_are_case_insensitive() -> None:
    check("Y = A and B or not C", lambda a, b, c: (a and b) or (not c), ["A", "B", "C"])


def test_precedence_and_over_xor_over_or() -> None:
    check("Y = A | B ^ C & D", lambda a, b, c, d: a or (b != (c and d)), list("ABCD"))


def test_not_binds_tighter_than_and() -> None:
    check("Y = NOT A AND B", lambda a, b: (not a) and b, ["A", "B"])


def test_parentheses_override_precedence() -> None:
    check("Y = (A | B) & C", lambda a, b, c: (a or b) and c, ["A", "B", "C"])


def test_chains_group_left_to_right() -> None:
    check("Y = A NAND B NAND C", lambda a, b, c: not ((not (a and b)) and c), ["A", "B", "C"])
    check("Y = A ^ B ^ C", lambda a, b, c: (a + b + c) % 2 == 1, ["A", "B", "C"])


def test_double_negation() -> None:
    check("Y = ~~A", lambda a: a, ["A"])


def test_five_input_expression() -> None:
    check("Y = ((A & B) | (C ^ D)) & ~E",
          lambda a, b, c, d, e: ((a and b) or (c != d)) and not e, list("ABCDE"))


def test_full_adder_two_outputs_matches_arithmetic() -> None:
    text = "SUM = A ^ B ^ CIN\nCOUT = (A & B) | (CIN & (A ^ B))"
    check(text, lambda a, b, c: ((a + b + c) % 2, (a + b + c) // 2), ["A", "B", "CIN"])


def test_semicolons_and_blank_lines_separate_equations() -> None:
    circuit = parse_to_circuit("\n\nP = A & B; Q = A | B;\n\n")
    assert [o.name for o in circuit.outputs] == ["P", "Q"]


def test_later_equation_can_use_earlier_output() -> None:
    check("S = A ^ B\nY = S & C", lambda a, b, c: (a != b, (a != b) and c), ["A", "B", "C"])


def test_plain_signal_equation_needs_no_gate() -> None:
    circuit = parse_to_circuit("Y = A")
    assert circuit.nodes == [] and circuit.outputs[0].source == "A"


def test_generated_gate_ids_never_clash_with_user_names() -> None:
    circuit = parse_to_circuit("Y = U1 & U2")
    assert circuit.inputs == ["U1", "U2"]
    assert circuit.nodes[0].id not in circuit.inputs
    assert validate_circuit(circuit) == []


def test_expression_tree_shape() -> None:
    tree = parse_equations("Y = A & (B | C)")[0].tree
    assert tree.gate.value == "AND"
    assert tree.args[0].name == "A"
    assert tree.args[1].gate.value == "OR"


@pytest.mark.parametrize("text, fragment", [
    ("", "at least one equation"),
    ("Y = (A & B", "ends too early"),
    ("Y = A &", "ends too early"),
    ("Y A & B", "Unexpected"),
    ("Y = A & & B", "Unexpected"),
    ("Y = A $ B", "Unexpected character '$'"),
    ("Y = A & 1", "Constants"),
    ("= A & B", "Unexpected"),
    ("Y = A & B\nY = A | B", "more than once"),
    ("Y = Z & A\nZ = A | B", "before it is defined"),
])
def test_invalid_expressions_give_clear_errors(text: str, fragment: str) -> None:
    with pytest.raises(ExpressionError) as info:
        parse_to_circuit(text)
    assert fragment in info.value.message


def test_error_reports_line_and_column() -> None:
    with pytest.raises(ExpressionError) as info:
        parse_to_circuit("P = A & B\nQ = A $ B")
    assert (info.value.line, info.value.column) == (2, 7)


def test_api_parse_success() -> None:
    response = client.post("/api/parse", json={"text": "Y = (A & B) | C"})
    assert response.status_code == 200
    body = response.json()
    assert body["circuit"]["inputs"] == ["A", "B", "C"]
    assert body["trees"]["Y"]["gate"] == "OR"
    table = client.post("/api/truth-table", json=body["circuit"]).json()
    assert [r["outputs"][0] for r in table["rows"]] == [0, 1, 0, 1, 0, 1, 1, 1]


def test_api_parse_error() -> None:
    response = client.post("/api/parse", json={"text": "Y = A &"})
    assert response.status_code == 422
    assert "ends too early" in response.json()["detail"]["message"]

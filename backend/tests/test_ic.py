"""IC library: pin mappings, chip behaviour, and chips used inside circuits."""
import re
import shutil
import subprocess

import pytest
from fastapi.testclient import TestClient

from app.core.evaluate import CircuitError
from app.core.ic_library import IC_LIBRARY, get_ic
from app.core.ir import Circuit, GateType, IcInstance, Node, Output
from app.core.testbench_gen import generate_testbench
from app.core.truth_table import generate_truth_table
from app.core.validate import validate_circuit
from app.core.verilog_gen import generate_verilog
from app.main import app

client = TestClient(app)
needs_iverilog = pytest.mark.skipif(
    shutil.which("iverilog") is None or shutil.which("vvp") is None, reason="Icarus Verilog is not installed"
)

# Hand-written from the standard DIP-14 pin diagrams: gate -> (input pins, output pin).
EXPECTED_PINOUT = {
    "7400": [((1, 2), 3), ((4, 5), 6), ((9, 10), 8), ((12, 13), 11)],
    "7402": [((2, 3), 1), ((5, 6), 4), ((8, 9), 10), ((11, 12), 13)],
    "7404": [((1,), 2), ((3,), 4), ((5,), 6), ((9,), 8), ((11,), 10), ((13,), 12)],
    "7408": [((1, 2), 3), ((4, 5), 6), ((9, 10), 8), ((12, 13), 11)],
    "7432": [((1, 2), 3), ((4, 5), 6), ((9, 10), 8), ((12, 13), 11)],
    "7486": [((1, 2), 3), ((4, 5), 6), ((9, 10), 8), ((12, 13), 11)],
}
# Plain-Python behaviour of one gate, written separately from the engine.
BEHAVIOUR = {
    "7400": lambda a, b: not (a and b), "7402": lambda a, b: not (a or b),
    "7404": lambda a: not a, "7408": lambda a, b: a and b,
    "7432": lambda a, b: a or b, "7486": lambda a, b: a != b,
}


def test_all_required_chips_exist() -> None:
    assert sorted(IC_LIBRARY) == sorted(EXPECTED_PINOUT)


@pytest.mark.parametrize("part", sorted(EXPECTED_PINOUT))
def test_pin_mapping_matches_the_datasheet_layout(part: str) -> None:
    chip = get_ic(part)
    assert chip is not None
    assert [(tuple(g.input_pins), g.output_pin) for g in chip.gates] == EXPECTED_PINOUT[part]
    assert chip.gate_count == len(EXPECTED_PINOUT[part])


@pytest.mark.parametrize("part", sorted(EXPECTED_PINOUT))
def test_every_pin_is_described_exactly_once(part: str) -> None:
    chip = get_ic(part)
    assert chip is not None
    assert [p.number for p in chip.pins] == list(range(1, 15))
    power = {p.number: p.name for p in chip.pins if p.role == "power"}
    assert power == {7: "GND", 14: "VCC"}
    for pin in chip.pins:
        assert (pin.gate is None) == (pin.role == "power")
    assert chip.datasheet_title and chip.datasheet_url.startswith("https://")
    assert "Ideal digital" in chip.note


def test_pin_names_for_a_known_chip() -> None:
    names = {p.number: p.name for p in get_ic("7400").pins}  # type: ignore[union-attr]
    assert (names[9], names[10], names[8]) == ("3A", "3B", "3Y")
    assert (names[1], names[3], names[7], names[14]) == ("1A", "1Y", "GND", "VCC")


def wired_chip(part: str) -> Circuit:
    """Every gate of one chip wired to its own fresh inputs, every output observed."""
    chip = get_ic(part)
    assert chip is not None
    inputs: list[str] = []
    pins: dict[str, str | None] = {}
    for gate in chip.gates:
        for pin in gate.input_pins:
            name = f"I{pin}"
            inputs.append(name)
            pins[str(pin)] = name
    outputs = [Output(name=f"Y{g.index}", source=f"U1_{g.output_name}") for g in chip.gates]
    return Circuit(inputs=inputs, outputs=outputs, ics=[IcInstance(id="U1", part=part, inputs=pins)])


@pytest.mark.parametrize("part", sorted(EXPECTED_PINOUT))
def test_each_chip_behaves_like_its_gate(part: str) -> None:
    chip = get_ic(part)
    assert chip is not None
    table = generate_truth_table(wired_chip(part))
    position = {name: i for i, name in enumerate(table.input_names)}
    for row in table.rows:
        for gate, got in zip(chip.gates, row.outputs):
            args = [bool(row.inputs[position[f"I{p}"]]) for p in gate.input_pins]
            assert got == int(BEHAVIOUR[part](*args)), (part, gate.index, row)


def test_half_adder_built_from_two_chips_matches_arithmetic() -> None:
    circuit = Circuit(
        inputs=["A", "B"],
        outputs=[Output(name="SUM", source="U1_1Y"), Output(name="CARRY", source="U2_1Y")],
        ics=[IcInstance(id="U1", part="7486", inputs={"1": "A", "2": "B"}),
             IcInstance(id="U2", part="7408", inputs={"1": "A", "2": "B"})],
    )
    for row in generate_truth_table(circuit).rows:
        total = row.inputs[0] + row.inputs[1]
        assert row.outputs == [total % 2, total // 2]


def test_chip_output_can_feed_another_chip_and_normal_gates() -> None:
    # Y = NOT (NOT A AND B), using a 7404 inverter into a 7400 NAND, then an ordinary NOT gate
    circuit = Circuit(
        inputs=["A", "B"], outputs=[Output(name="Y", source="G1")],
        nodes=[Node(id="G1", type=GateType.NOT, inputs=["U2_1Y"])],
        ics=[IcInstance(id="U1", part="7404", inputs={"1": "A"}),
             IcInstance(id="U2", part="7400", inputs={"1": "U1_1Y", "2": "B"})],
    )
    for row in generate_truth_table(circuit).rows:
        a, b = bool(row.inputs[0]), bool(row.inputs[1])
        assert row.outputs == [int((not a) and b)]


def test_unused_gates_are_ignored() -> None:
    circuit = Circuit(inputs=["A", "B"], outputs=[Output(name="Y", source="U1_2Y")],
                      ics=[IcInstance(id="U1", part="7400", inputs={"4": "A", "5": "B"})])
    assert validate_circuit(circuit) == []
    assert len(generate_truth_table(circuit).rows) == 4


def test_half_wired_gate_is_reported() -> None:
    circuit = Circuit(inputs=["A"], outputs=[Output(name="Y", source="U1_1Y")],
                      ics=[IcInstance(id="U1", part="7400", inputs={"1": "A"})])
    issues = validate_circuit(circuit)
    assert any(i.code == "disconnected_input" for i in issues)
    with pytest.raises(CircuitError):
        generate_verilog(circuit)


def test_wrong_pin_unknown_chip_and_duplicate_ids_are_reported() -> None:
    base = dict(inputs=["A", "B"], outputs=[Output(name="Y", source="A")])
    codes = lambda ics: {i.code for i in validate_circuit(Circuit(**base, ics=ics))}  # noqa: E731
    assert "bad_ic_pin" in codes([IcInstance(id="U1", part="7400", inputs={"3": "A"})])  # pin 3 is an output
    assert "bad_ic_pin" in codes([IcInstance(id="U1", part="7400", inputs={"7": "A"})])  # pin 7 is GND
    assert "unknown_ic" in codes([IcInstance(id="U1", part="9999")])
    assert "duplicate_name" in codes([IcInstance(id="U1", part="7404"), IcInstance(id="U1", part="7404")])


def test_loop_through_a_chip_is_detected() -> None:
    circuit = Circuit(inputs=["A"], outputs=[Output(name="Y", source="U1_1Y")],
                      ics=[IcInstance(id="U1", part="7400", inputs={"1": "A", "2": "U1_1Y"})])
    assert "combinational_loop" in {i.code for i in validate_circuit(circuit)}


def test_verilog_mentions_the_chip_gate() -> None:
    code = generate_verilog(wired_chip("7408"))
    assert "// U1 (7408) gate 3: pins 9,10 to pin 8" in code
    assert "assign U1_3Y = I9 & I10;" in code


@needs_iverilog
def test_chip_circuit_compiles_and_passes_its_testbench(tmp_path) -> None:
    circuit = Circuit(
        inputs=["A", "B"],
        outputs=[Output(name="SUM", source="U1_1Y"), Output(name="CARRY", source="U2_1Y")],
        ics=[IcInstance(id="U1", part="7486", inputs={"1": "A", "2": "B"}),
             IcInstance(id="U2", part="7408", inputs={"1": "A", "2": "B"})],
    )
    (tmp_path / "d.v").write_text(generate_verilog(circuit))
    (tmp_path / "t.v").write_text(generate_testbench(circuit))
    subprocess.run(["iverilog", "-o", "s", "d.v", "t.v"], cwd=tmp_path, check=True, capture_output=True, timeout=30)
    out = subprocess.run(["vvp", "s"], cwd=tmp_path, capture_output=True, text=True, timeout=30).stdout
    assert re.search(r"SUMMARY total=4 passed=4 failed=0", out)


def test_api_lists_and_fetches_chips() -> None:
    listing = client.get("/api/ic-library")
    assert listing.status_code == 200
    assert [c["part"] for c in listing.json()] == ["7400", "7402", "7404", "7408", "7432", "7486"]
    one = client.get("/api/ic-library/7402").json()
    assert one["gates"][0] == {"index": 1, "input_pins": [2, 3], "output_pin": 1, "output_name": "1Y"}
    assert client.get("/api/ic-library/9999").status_code == 404


def test_api_accepts_circuits_with_chips() -> None:
    body = Circuit(inputs=["A", "B"], outputs=[Output(name="Y", source="U1_1Y")],
                   ics=[IcInstance(id="U1", part="7400", inputs={"1": "A", "2": "B"})]).model_dump(mode="json")
    assert client.post("/api/circuit/validate", json=body).json()["valid"] is True
    rows = client.post("/api/truth-table", json=body).json()["rows"]
    assert [r["outputs"] for r in rows] == [[1], [1], [1], [0]]
    assert client.post("/api/verilog/generate", json=body).status_code == 200

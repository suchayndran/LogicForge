"""Gate behaviour. One function defines each gate's logic for any number of inputs."""
from app.core.ir import GateType, SINGLE_INPUT_GATES


def evaluate_gate(gate: GateType, values: list[bool]) -> bool:
    """Return the gate output for the given input values."""
    if gate in SINGLE_INPUT_GATES:
        if len(values) != 1:
            raise ValueError(f"{gate.value} needs exactly 1 input, got {len(values)}")
    elif len(values) < 2:
        raise ValueError(f"{gate.value} needs at least 2 inputs, got {len(values)}")

    if gate is GateType.BUFFER:
        return values[0]
    if gate is GateType.NOT:
        return not values[0]
    if gate is GateType.AND:
        return all(values)
    if gate is GateType.NAND:
        return not all(values)
    if gate is GateType.OR:
        return any(values)
    if gate is GateType.NOR:
        return not any(values)
    # Multi-input XOR is odd parity (the usual definition).
    parity = sum(values) % 2 == 1
    if gate is GateType.XOR:
        return parity
    return not parity  # XNOR

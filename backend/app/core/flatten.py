"""Expand placed chips (IcInstance) into ordinary gates, so there is one logic engine."""
from app.core.ic_library import get_ic
from app.core.ir import Circuit, Issue, Node


def flatten(circuit: Circuit) -> tuple[Circuit, list[Issue]]:
    """Return an equivalent circuit with no chips, plus any problems with the chips.

    A chip gate becomes a normal gate whose id is the signal its output pin drives
    (for example "U1_1Y"). A gate with nothing wired to it, and whose output nobody
    uses, is left out, like an unused gate on a real chip.
    """
    issues: list[Issue] = []
    if not circuit.ics:
        return circuit, issues

    used_signals: set[str] = set()
    for node in circuit.nodes:
        used_signals.update(s for s in node.inputs if s is not None)
    used_signals.update(o.source for o in circuit.outputs if o.source is not None)
    for inst in circuit.ics:
        used_signals.update(s for s in inst.inputs.values() if s is not None)

    nodes = list(circuit.nodes)
    seen_ids: set[str] = set()
    for inst in circuit.ics:
        if inst.id in seen_ids:
            issues.append(Issue(code="duplicate_name", message=f"The name '{inst.id}' is used more than once.", where=inst.id))
        seen_ids.add(inst.id)
        definition = get_ic(inst.part)
        if definition is None:
            issues.append(Issue(code="unknown_ic", message=f"Chip '{inst.id}' has an unknown part number '{inst.part}'.", where=inst.id))
            continue
        valid_pins = {str(p) for g in definition.gates for p in g.input_pins}
        for pin in inst.inputs:
            if pin not in valid_pins:
                issues.append(Issue(code="bad_ic_pin", message=f"Pin {pin} of chip '{inst.id}' ({inst.part}) is not an input pin.", where=inst.id))
        for gate in definition.gates:
            signal = f"{inst.id}_{gate.output_name}"
            sources = [inst.inputs.get(str(p)) for p in gate.input_pins]
            if all(s is None for s in sources) and signal not in used_signals:
                continue  # unused gate
            pins = ",".join(str(p) for p in gate.input_pins)
            nodes.append(Node(
                id=signal, type=definition.gate_type, inputs=sources,
                label=f"{inst.id} ({inst.part}) gate {gate.index}: pins {pins} to pin {gate.output_pin}",
            ))
    return circuit.model_copy(update={"nodes": nodes, "ics": []}), issues

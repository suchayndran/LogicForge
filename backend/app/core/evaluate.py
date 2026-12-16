"""Evaluate a validated circuit for one set of input values."""
import networkx as nx

from app.core.gates import evaluate_gate
from app.core.ir import Circuit
from app.core.validate import build_graph, validate_circuit


class CircuitError(ValueError):
    """Raised when a circuit fails validation. `issues` lists every problem."""

    def __init__(self, issues):
        self.issues = issues
        super().__init__("; ".join(i.message for i in issues))


def require_valid(circuit: Circuit) -> None:
    issues = validate_circuit(circuit)
    if issues:
        raise CircuitError(issues)


def evaluation_order(circuit: Circuit) -> list[str]:
    """Gate ids in an order where every gate comes after the gates feeding it."""
    graph = build_graph(circuit)
    gate_ids = {n.id for n in circuit.nodes}
    return [s for s in nx.topological_sort(graph) if s in gate_ids]


def evaluate_circuit(circuit: Circuit, assignment: dict[str, bool], order: list[str] | None = None) -> dict[str, bool]:
    """Return {output name: value}. Pass `order` to avoid recomputing it in loops."""
    order = order if order is not None else evaluation_order(circuit)
    values: dict[str, bool] = dict(assignment)
    by_id = {n.id: n for n in circuit.nodes}
    for gate_id in order:
        node = by_id[gate_id]
        values[gate_id] = evaluate_gate(node.type, [values[s] for s in node.inputs])  # type: ignore[index]
    return {o.name: values[o.source] for o in circuit.outputs}  # type: ignore[index]

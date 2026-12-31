"""Validation of an LF-IR circuit. Returns every problem found, not just the first."""
import networkx as nx

from app.core.flatten import flatten
from app.core.ir import Circuit, Issue, SINGLE_INPUT_GATES


def build_graph(circuit: Circuit) -> nx.DiGraph:
    """Directed graph: an edge a -> b means signal a feeds gate b."""
    graph: nx.DiGraph = nx.DiGraph()
    graph.add_nodes_from(circuit.inputs)
    graph.add_nodes_from(n.id for n in circuit.nodes)
    for node in circuit.nodes:
        for source in node.inputs:
            if source is not None and source in graph:
                graph.add_edge(source, node.id)
    return graph


def validate_circuit(circuit: Circuit) -> list[Issue]:
    circuit, issues = flatten(circuit)  # placed chips become ordinary gates first

    # Names must be unique across inputs and gate ids, because they share one namespace.
    seen: set[str] = set()
    for name in [*circuit.inputs, *(n.id for n in circuit.nodes)]:
        if name in seen:
            issues.append(Issue(code="duplicate_name", message=f"The name '{name}' is used more than once.", where=name))
        seen.add(name)
    if not circuit.inputs:
        issues.append(Issue(code="no_inputs", message="The circuit has no inputs."))
    if not circuit.outputs:
        issues.append(Issue(code="no_outputs", message="The circuit has no outputs."))
    out_names = [o.name for o in circuit.outputs]
    for name in set(out_names):
        if out_names.count(name) > 1:
            issues.append(Issue(code="duplicate_output", message=f"Output '{name}' is defined more than once.", where=name))

    signals = set(circuit.inputs) | {n.id for n in circuit.nodes}

    for node in circuit.nodes:
        wanted = 1 if node.type in SINGLE_INPUT_GATES else 2
        exact = node.type in SINGLE_INPUT_GATES
        if len(node.inputs) < wanted or (exact and len(node.inputs) != 1):
            issues.append(Issue(
                code="wrong_input_count",
                message=f"Gate '{node.id}' ({node.type.value}) has {len(node.inputs)} input(s); "
                        f"it needs {'exactly 1' if exact else 'at least 2'}.",
                where=node.id,
            ))
        for position, source in enumerate(node.inputs, start=1):
            if source is None:
                issues.append(Issue(code="disconnected_input", message=f"Input {position} of gate '{node.id}' is not connected.", where=node.id))
            elif source not in signals:
                issues.append(Issue(code="unknown_signal", message=f"Gate '{node.id}' reads '{source}', which does not exist.", where=node.id))

    for out in circuit.outputs:
        if out.source is None:
            issues.append(Issue(code="disconnected_output", message=f"Output '{out.name}' is not connected.", where=out.name))
        elif out.source not in signals:
            issues.append(Issue(code="unknown_signal", message=f"Output '{out.name}' reads '{out.source}', which does not exist.", where=out.name))

    # Combinational loop: any cycle in the gate graph.
    graph = build_graph(circuit)
    if not nx.is_directed_acyclic_graph(graph):
        cycle = nx.find_cycle(graph)
        path = " -> ".join([cycle[0][0]] + [edge[1] for edge in cycle])
        issues.append(Issue(code="combinational_loop", message=f"Combinational loop found: {path}.", where=cycle[0][0]))

    return issues

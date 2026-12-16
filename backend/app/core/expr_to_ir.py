"""Turn parsed equations into the common LF-IR circuit."""
from app.core.expr_parser import Equation, ExprNode, ExpressionError, parse_equations
from app.core.ir import Circuit, GateType, Node, Output


def _all_names(node: ExprNode) -> list[str]:
    """Variable names in order of first appearance, left to right."""
    if node.kind == "var":
        return [node.name or ""]
    return [n for arg in node.args for n in _all_names(arg)]


def equations_to_circuit(equations: list[Equation], name: str = "logicforge") -> Circuit:
    outputs = [eq.output for eq in equations]
    for position, out in enumerate(outputs):
        if out in outputs[:position]:
            raise ExpressionError(f"Output '{out}' is defined more than once.", equations[position].line)

    # An output may be used in later equations; anything else on the right is a primary input.
    defined: dict[str, str | None] = {}  # output name -> signal that drives it
    inputs: list[str] = []
    for eq in equations:
        for var in _all_names(eq.tree):
            if var in outputs and var not in defined:
                raise ExpressionError(
                    f"'{var}' is used on line {eq.line} before it is defined. "
                    f"Define '{var}' on an earlier line.", eq.line,
                )
            if var not in outputs and var not in inputs:
                inputs.append(var)
        defined[eq.output] = None

    reserved = set(inputs) | set(outputs)
    counter = 0
    nodes: list[Node] = []

    def new_id() -> str:
        nonlocal counter
        counter += 1
        while f"U{counter}" in reserved:
            counter += 1
        return f"U{counter}"

    def lower(tree: ExprNode) -> str:
        """Return the signal that carries this subtree's value, adding gates as needed."""
        if tree.kind == "var":
            return defined[tree.name] if tree.name in defined else tree.name  # type: ignore[index,return-value]
        sources = [lower(arg) for arg in tree.args]
        gate_id = new_id()
        nodes.append(Node(id=gate_id, type=tree.gate or GateType.BUFFER, inputs=list(sources)))
        return gate_id

    circuit_outputs: list[Output] = []
    for eq in equations:
        source = lower(eq.tree)
        defined[eq.output] = source
        circuit_outputs.append(Output(name=eq.output, source=source))

    return Circuit(name=name, inputs=inputs, outputs=circuit_outputs, nodes=nodes)


def parse_to_circuit(text: str, name: str = "logicforge") -> Circuit:
    """Equations text -> validated-shape LF-IR circuit. Raises ExpressionError on bad input."""
    return equations_to_circuit(parse_equations(text), name)

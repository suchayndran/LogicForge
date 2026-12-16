"""Turn circuit names into safe, unique Verilog identifiers."""
import re

from app.core.ir import Circuit

# Reserved words in Verilog-2001 (what Icarus Verilog accepts by default).
VERILOG_KEYWORDS = frozenset("""
always and assign automatic begin buf bufif0 bufif1 case casex casez cell cmos config deassign
default defparam design disable edge else end endcase endconfig endfunction endgenerate endmodule
endprimitive endspecify endtable endtask event for force forever fork function generate genvar
highz0 highz1 if ifnone incdir include initial inout input instance integer join large liblist
library localparam macromodule medium module nand negedge nmos nor noshowcancelled not notif0 notif1
or output parameter pmos posedge primitive pull0 pull1 pulldown pullup pulsestyle_onevent
pulsestyle_ondetect rcmos real realtime reg release repeat rnmos rpmos rtran rtranif0 rtranif1
scalared showcancelled signed small specify specparam strong0 strong1 supply0 supply1 table task
time tran tranif0 tranif1 tri tri0 tri1 triand trior trireg unsigned use uwire vectored wait wand
weak0 weak1 while wire wor xnor xor
""".split())


def sanitize(name: str, fallback: str = "sig") -> str:
    """Replace illegal characters and avoid keywords and leading digits."""
    cleaned = re.sub(r"[^A-Za-z0-9_$]", "_", name) or fallback
    if not re.match(r"[A-Za-z_]", cleaned[0]):
        cleaned = f"{fallback}_{cleaned}"
    if cleaned in VERILOG_KEYWORDS:
        cleaned += "_"
    return cleaned


class NameMap:
    """Maps inputs, outputs and gate ids to unique Verilog names.

    Inputs and outputs keep their names where possible; gate wires are renamed on a clash.
    """

    def __init__(self, circuit: Circuit):
        self._used: set[str] = set()
        self.inputs = {n: self._claim(n, "in") for n in circuit.inputs}
        self.outputs = {o.name: self._claim(o.name, "out") for o in circuit.outputs}
        self.gates = {n.id: self._claim(n.id, "n") for n in circuit.nodes}
        self.module = sanitize(circuit.name, "logicforge")

    def _claim(self, raw: str, suffix: str) -> str:
        name = sanitize(raw)
        candidate, count = name, 1
        while candidate in self._used:
            candidate = f"{name}_{suffix}" if count == 1 else f"{name}_{suffix}{count}"
            count += 1
        self._used.add(candidate)
        return candidate

    def signal(self, circuit_signal: str) -> str:
        """Verilog name for any circuit signal (an input or a gate)."""
        return self.inputs.get(circuit_signal) or self.gates[circuit_signal]

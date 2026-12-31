"""LogicForge Intermediate Representation (LF-IR).

Every input method (visual editor, Boolean expressions, ...) must produce a Circuit.
A signal is either a primary input name or the id of a gate node (a gate drives
one signal, named after its id).
"""
from enum import Enum

from pydantic import BaseModel, Field


class GateType(str, Enum):
    AND = "AND"
    OR = "OR"
    NOT = "NOT"
    NAND = "NAND"
    NOR = "NOR"
    XOR = "XOR"
    XNOR = "XNOR"
    BUFFER = "BUFFER"


# Gates that take exactly one input; all others take two or more.
SINGLE_INPUT_GATES = {GateType.NOT, GateType.BUFFER}


class Node(BaseModel):
    """One gate. `inputs` lists signal names; None means 'not connected yet'."""
    id: str = Field(min_length=1)
    type: GateType
    inputs: list[str | None]
    label: str | None = None  # free-form metadata, e.g. "U1A of 7400"


class Output(BaseModel):
    """A named circuit output driven by some signal."""
    name: str = Field(min_length=1)
    source: str | None  # None means 'not connected yet'


class IcInstance(BaseModel):
    """A placed chip (for example a 7400). It is expanded into gates before use.

    `inputs` maps an input pin number (as text, e.g. "1") to the signal wired to it, or
    None if nothing is wired. Each gate's output pin drives a signal named
    "<id>_<output pin name>", for example "U1_1Y".
    """
    id: str = Field(min_length=1)
    part: str
    inputs: dict[str, str | None] = {}


class Circuit(BaseModel):
    name: str = "logicforge"
    inputs: list[str]
    outputs: list[Output]
    nodes: list[Node] = []
    ics: list[IcInstance] = []


class Issue(BaseModel):
    """One problem found while validating a circuit."""
    code: str
    message: str
    where: str | None = None

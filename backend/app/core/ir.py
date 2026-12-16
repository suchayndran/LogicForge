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


class Circuit(BaseModel):
    name: str = "logicforge"
    inputs: list[str]
    outputs: list[Output]
    nodes: list[Node] = []


class Issue(BaseModel):
    """One problem found while validating a circuit."""
    code: str
    message: str
    where: str | None = None

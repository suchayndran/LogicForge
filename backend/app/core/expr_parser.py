"""Boolean expression parser (Lark) producing an expression tree per equation.

Precedence, tightest first:  NOT (~)  >  AND/NAND (&)  >  XOR/XNOR (^)  >  OR/NOR (|)
Chains of the same level group left to right: A NAND B NAND C = (A NAND B) NAND C.
Keywords are case-insensitive; signal names are case-sensitive.
"""
from __future__ import annotations

from typing import Literal

from lark import Lark, Token, Transformer
from lark.exceptions import UnexpectedCharacters, UnexpectedEOF, UnexpectedToken
from pydantic import BaseModel

from app.core.ir import GateType


class ExpressionError(ValueError):
    """A syntax or meaning problem in the user's equations, with a position when known."""

    def __init__(self, message: str, line: int | None = None, column: int | None = None):
        super().__init__(message)
        self.message = message
        self.line = line
        self.column = column


class ExprNode(BaseModel):
    """Expression tree node: a variable, or a gate applied to arguments."""
    kind: Literal["var", "gate"]
    name: str | None = None
    gate: GateType | None = None
    args: list["ExprNode"] = []


class Equation(BaseModel):
    output: str
    tree: ExprNode
    line: int


GRAMMAR = r"""
start: _SEP* equation (_SEP+ equation)* _SEP*
equation: NAME "=" expr

?expr: or_expr
?or_expr: xor_expr | or_expr OR_OP xor_expr -> binary
?xor_expr: and_expr | xor_expr XOR_OP and_expr -> binary
?and_expr: not_expr | and_expr AND_OP not_expr -> binary
?not_expr: NOT_OP not_expr -> negate
         | atom
?atom: NAME -> var
     | "(" expr ")"

NAME: /(?!(?:nand|nor|xnor|and|or|not|xor)\b)[A-Za-z_][A-Za-z0-9_]*/i
AND_OP: /(?:(?:nand|and)\b|&)/i
OR_OP: /(?:(?:nor|or)\b|\|)/i
XOR_OP: /(?:(?:xnor|xor)\b|\^)/i
NOT_OP: /(?:not\b|~)/i
_SEP: /[\n;]+/

%ignore /[ \t\r]+/
"""

_GATES = {
    "&": GateType.AND, "and": GateType.AND, "nand": GateType.NAND,
    "|": GateType.OR, "or": GateType.OR, "nor": GateType.NOR,
    "^": GateType.XOR, "xor": GateType.XOR, "xnor": GateType.XNOR,
    "~": GateType.NOT, "not": GateType.NOT,
}

_TOKEN_WORDS = {
    "NAME": "a signal name", "AND_OP": "AND", "OR_OP": "OR", "XOR_OP": "XOR",
    "NOT_OP": "NOT", "LPAR": "'('", "RPAR": "')'", "EQUAL": "'='",
    "_SEP": "a new line", "$END": "the end",
}

_parser = Lark(GRAMMAR, parser="lalr", start="start")


class _ToTree(Transformer):
    def var(self, items):
        return ExprNode(kind="var", name=str(items[0]))

    def negate(self, items):
        return ExprNode(kind="gate", gate=GateType.NOT, args=[items[1]])

    def binary(self, items):
        left, op, right = items
        return ExprNode(kind="gate", gate=_GATES[str(op).lower()], args=[left, right])

    def equation(self, items):
        name: Token = items[0]
        return Equation(output=str(name), tree=items[1], line=name.line)

    def start(self, items):
        return list(items)


def _friendly(expected) -> str:
    words = sorted({_TOKEN_WORDS.get(t, t) for t in expected})
    return ", ".join(words[:6])


def parse_equations(text: str) -> list[Equation]:
    """Parse text such as 'Y = (A & B) | C' (several equations allowed) into trees."""
    if not text.strip():
        raise ExpressionError("Type at least one equation, for example: Y = A AND B")
    try:
        return _ToTree().transform(_parser.parse(text))
    except UnexpectedCharacters as err:
        char = text[err.pos_in_stream]
        hint = " Constants 0 and 1 are not supported yet." if char in "01" else ""
        raise ExpressionError(
            f"Unexpected character '{char}' at line {err.line}, column {err.column}.{hint}",
            err.line, err.column,
        ) from None
    except UnexpectedToken as err:
        if err.token.type == "$END":
            raise ExpressionError(
                f"The equation ends too early. Expected one of: {_friendly(err.expected)}.",
                err.line, err.column,
            ) from None
        raise ExpressionError(
            f"Unexpected '{err.token}' at line {err.line}, column {err.column}. "
            f"Expected one of: {_friendly(err.expected)}.",
            err.line, err.column,
        ) from None
    except UnexpectedEOF:
        raise ExpressionError("The equation ends too early.") from None

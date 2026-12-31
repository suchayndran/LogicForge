"""Ideal digital models of common 7400-series chips (all DIP-14 packages).

IMPORTANT: these model logic behaviour only. Supply voltage, logic thresholds, timing,
current and other analog or electrical effects are NOT modelled. Pins 7 (GND) and 14 (VCC)
are listed for completeness but have no effect on the simulation.
"""
from typing import Literal

from pydantic import BaseModel

from app.core.ir import GateType

IDEAL_NOTE = (
    "Ideal digital behaviour only. Voltage levels, timing, current limits and power pins "
    "are not simulated."
)


class IcPin(BaseModel):
    number: int
    name: str
    role: Literal["input", "output", "power"]
    gate: int | None = None  # which internal gate the pin belongs to (1-based)


class IcGate(BaseModel):
    index: int
    input_pins: list[int]
    output_pin: int
    output_name: str  # also names the signal this pin drives, e.g. "1Y"


class IcDefinition(BaseModel):
    part: str
    name: str
    function: str
    gate_type: GateType
    package: str
    gate_count: int
    pins: list[IcPin]
    gates: list[IcGate]
    datasheet_title: str
    datasheet_url: str
    note: str = IDEAL_NOTE


# Each gate is (input pins, output pin). Gates are numbered in list order, starting at 1.
_QUAD_AND_STYLE = [((1, 2), 3), ((4, 5), 6), ((9, 10), 8), ((12, 13), 11)]   # 7400, 7408, 7432, 7486
_QUAD_NOR_STYLE = [((2, 3), 1), ((5, 6), 4), ((8, 9), 10), ((11, 12), 13)]   # 7402 has outputs first
_HEX_INVERTER = [((1,), 2), ((3,), 4), ((5,), 6), ((9,), 8), ((11,), 10), ((13,), 12)]


def _build(part: str, name: str, function: str, gate_type: GateType,
           layout: list[tuple[tuple[int, ...], int]], datasheet_title: str) -> IcDefinition:
    pins: dict[int, IcPin] = {}
    gates: list[IcGate] = []
    for index, (inputs, output) in enumerate(layout, start=1):
        for letter, pin in zip("AB", inputs):
            pins[pin] = IcPin(number=pin, name=f"{index}{letter}", role="input", gate=index)
        pins[output] = IcPin(number=output, name=f"{index}Y", role="output", gate=index)
        gates.append(IcGate(index=index, input_pins=list(inputs), output_pin=output, output_name=f"{index}Y"))
    pins[7] = IcPin(number=7, name="GND", role="power")
    pins[14] = IcPin(number=14, name="VCC", role="power")
    if sorted(pins) != list(range(1, 15)):  # guards against a typo in a layout above
        raise ValueError(f"{part}: pin layout does not cover pins 1 to 14 exactly once")
    return IcDefinition(
        part=part, name=name, function=function, gate_type=gate_type, package="DIP-14",
        gate_count=len(gates), pins=[pins[n] for n in sorted(pins)], gates=gates,
        datasheet_title=datasheet_title, datasheet_url=f"https://www.ti.com/product/SN{part}",
    )


IC_LIBRARY: dict[str, IcDefinition] = {d.part: d for d in [
    _build("7400", "Quad 2-input NAND", "Four independent NAND gates, Y = NOT (A AND B)",
           GateType.NAND, _QUAD_AND_STYLE,
           "Texas Instruments SNx400, SNx4LS00, SNx4S00 Quadruple 2-Input Positive-NAND Gates (SDLS025D)"),
    _build("7402", "Quad 2-input NOR", "Four independent NOR gates, Y = NOT (A OR B)",
           GateType.NOR, _QUAD_NOR_STYLE,
           "Texas Instruments SN7402 Quadruple 2-Input Positive-NOR Gates"),
    _build("7404", "Hex inverter", "Six independent NOT gates, Y = NOT A",
           GateType.NOT, _HEX_INVERTER,
           "Texas Instruments SN7404 Hex Inverters"),
    _build("7408", "Quad 2-input AND", "Four independent AND gates, Y = A AND B",
           GateType.AND, _QUAD_AND_STYLE,
           "Texas Instruments SN7408 Quadruple 2-Input Positive-AND Gates"),
    _build("7432", "Quad 2-input OR", "Four independent OR gates, Y = A OR B",
           GateType.OR, _QUAD_AND_STYLE,
           "Texas Instruments SN7432 Quadruple 2-Input Positive-OR Gates"),
    _build("7486", "Quad 2-input XOR", "Four independent XOR gates, Y = A XOR B",
           GateType.XOR, _QUAD_AND_STYLE,
           "Texas Instruments SN7486 Quadruple 2-Input XOR Gates"),
]}


def get_ic(part: str) -> IcDefinition | None:
    return IC_LIBRARY.get(part)

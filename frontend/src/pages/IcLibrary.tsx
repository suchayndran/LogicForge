import { Link } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import type { IcDefinition } from "../api";
import { useIcLibrary } from "../circuit/useIcLibrary";

/** Pins drawn like the real package: 1 to 7 down the left, 14 to 8 down the right. */
function Pinout({ chip }: { chip: IcDefinition }) {
  const pin = (n: number) => chip.pins.find((p) => p.number === n)!;
  return (
    <div role="img" aria-label={`Pin diagram of the ${chip.part}`}
         className="w-56 shrink-0 rounded border border-ink-500 bg-ink-800 px-3 py-2 font-mono text-xs">
      <div className="mx-auto mb-1 h-2 w-6 rounded-b-full bg-ink-950" aria-hidden />
      {Array.from({ length: 7 }, (_, r) => {
        const left = pin(r + 1);
        const right = pin(14 - r);
        const tone = (role: string) => (role === "power" ? "text-ink-500" : role === "output" ? "text-signal" : "");
        return (
          <div key={r} className="flex justify-between py-0.5">
            <span className={tone(left.role)}>{left.number} {left.name}</span>
            <span className={tone(right.role)}>{right.name} {right.number}</span>
          </div>
        );
      })}
    </div>
  );
}

export default function IcLibrary() {
  const { list, error, loading } = useIcLibrary();
  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-semibold">IC Library</h1>
      <p className="mt-2 max-w-2xl text-ink-300">
        Common 7400-series chips. Place one in the designer and wire it by pin number, like on a breadboard.
      </p>
      <p className="mt-3 max-w-2xl border-l-2 border-signal-dim pl-4 text-sm text-ink-300">
        These chips behave ideally: only the logic is simulated. Voltage levels, timing, current limits and the
        power pins (7 and 14) are not modelled. Unused gates on a chip are simply ignored.
      </p>

      {loading && <p role="status" className="mt-6 text-ink-300">Loading the chips…</p>}
      {error && <p role="alert" className="mt-6 text-amber-400">{error}</p>}

      <div className="mt-8 space-y-10">
        {list.map((chip) => (
          <section key={chip.part} aria-labelledby={`chip-${chip.part}`} className="border-t border-ink-700 pt-6">
            <div className="flex flex-wrap gap-6">
              <Pinout chip={chip} />
              <div className="min-w-0 flex-1">
                <h2 id={`chip-${chip.part}`} className="text-xl font-semibold">{chip.part} <span className="font-normal text-ink-300">{chip.name}</span></h2>
                <p className="mt-1 text-sm text-ink-300">{chip.function}</p>
                <p className="mt-1 text-sm text-ink-300">{chip.gate_count} gates inside · {chip.package}</p>
                <div className="mt-3 flex flex-wrap gap-3 text-sm">
                  <Link to={`/designer?add=${chip.part}`}
                        className="rounded bg-signal px-3 py-1.5 font-medium text-ink-950">Place in the designer</Link>
                  <a href={chip.datasheet_url} target="_blank" rel="noopener noreferrer"
                     className="flex items-center gap-1.5 rounded border border-ink-500 px-3 py-1.5 hover:bg-ink-800">
                    Datasheet <ExternalLink size={13} aria-hidden />
                  </a>
                </div>
                <p className="mt-2 text-xs text-ink-500">{chip.datasheet_title}</p>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full border-collapse text-left font-mono text-xs">
                <caption className="sr-only">Gates of the {chip.part}</caption>
                <thead className="text-ink-300">
                  <tr><th className="px-2 py-1">Gate</th><th className="px-2 py-1">Input pins</th><th className="px-2 py-1">Output pin</th></tr>
                </thead>
                <tbody>
                  {chip.gates.map((g) => (
                    <tr key={g.index} className="border-t border-ink-800">
                      <td className="px-2 py-1">{g.index}</td>
                      <td className="px-2 py-1">{g.input_pins.join(", ")}</td>
                      <td className="px-2 py-1 text-signal">{g.output_pin}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

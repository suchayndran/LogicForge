import { Link } from "react-router-dom";
import { NAV_ITEMS } from "../nav";
import ApiStatus from "../components/ApiStatus";

export default function Dashboard() {
  const tools = NAV_ITEMS.filter((n) => n.path !== "/");
  return (
    <div className="max-w-4xl">
      <h1 className="text-3xl font-semibold tracking-tight">Design, generate and verify digital logic</h1>
      <p className="mt-3 max-w-xl text-ink-300">
        Build a circuit or type its equations. LogicForge produces the truth table, Verilog and a
        self-checking testbench, then runs them in Icarus Verilog.
      </p>
      <div className="mt-4"><ApiStatus /></div>

      <ul className="mt-10 divide-y divide-ink-700 border-y border-ink-700">
        {tools.map(({ path, label, icon: Icon, summary, stage, ready }) => (
          <li key={path}>
            <Link to={path} className="flex items-center gap-4 px-2 py-4 hover:bg-ink-900">
              <Icon size={20} className="text-signal" aria-hidden />
              <span className="flex-1">
                <span className="block font-medium">{label}</span>
                <span className="block text-sm text-ink-300">{summary}</span>
              </span>
              <span className="text-xs text-ink-500">{ready ? "Ready" : `Arrives in stage ${stage}`}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

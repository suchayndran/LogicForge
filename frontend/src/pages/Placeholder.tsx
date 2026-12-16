import { useLocation } from "react-router-dom";
import { NAV_ITEMS } from "../nav";

/** Honest stand-in for pages whose features are built in later stages. */
export default function Placeholder() {
  const { pathname } = useLocation();
  const item = NAV_ITEMS.find((n) => n.path === pathname);
  if (!item) return <h1 className="text-xl">Page not found</h1>;
  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-semibold">{item.label}</h1>
      <p className="mt-3 text-ink-300">{item.summary}</p>
      <p className="mt-6 border-l-2 border-signal-dim pl-4 text-sm text-ink-300">
        Not built yet. This page becomes functional in stage {item.stage}.
      </p>
    </div>
  );
}

import { useEffect, useState } from "react";

interface Health {
  status: string;
  version: string;
  iverilog_available: boolean;
}

/** Shows whether the backend is reachable and whether Icarus Verilog is installed. */
export default function ApiStatus() {
  const [health, setHealth] = useState<Health | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setHealth)
      .catch(() => setFailed(true));
  }, []);

  if (failed) {
    return (
      <p role="status" className="text-sm text-amber-400">
        Backend not reachable. Start it with: uvicorn app.main:app --reload (inside the backend folder).
      </p>
    );
  }
  if (!health) return <p role="status" className="text-sm text-ink-500">Checking backend…</p>;
  return (
    <p role="status" className="text-sm text-ink-300">
      Backend v{health.version} is running.{" "}
      {health.iverilog_available
        ? "Icarus Verilog found."
        : "Icarus Verilog not found, so simulation will be unavailable until it is installed."}
    </p>
  );
}

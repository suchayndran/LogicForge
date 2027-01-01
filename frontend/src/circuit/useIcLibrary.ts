import { useEffect, useState } from "react";
import { api, type IcDefinition } from "../api";

/** Loads the chip definitions from the backend once per page. */
export function useIcLibrary() {
  const [list, setList] = useState<IcDefinition[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    api.ics()
      .then((chips) => { if (!cancelled && Array.isArray(chips)) setList(chips); })
      .catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load the chips."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const byPart: Record<string, IcDefinition> = Object.fromEntries(list.map((c) => [c.part, c]));
  return { list, byPart, error, loading };
}

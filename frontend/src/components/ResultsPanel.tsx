import { useState } from "react";
import { Download, Play } from "lucide-react";
import type { HdlFile, Issue, TruthTable } from "../api";

export interface GeneratedFiles { verilog: HdlFile; testbench: HdlFile; stale: boolean }

interface Props {
  issues: Issue[] | null;
  apiError: string | null;
  table: TruthTable | null;
  currentRow: number | null;
  files: GeneratedFiles | null;
  generating: boolean;
  onGenerate: () => void;
}

const PAGE_SIZE = 16;
type Tab = "table" | "verilog" | "testbench";

function download(file: HdlFile) {
  const url = URL.createObjectURL(new Blob([file.code], { type: "text/plain" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = file.filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function ResultsPanel({ issues, apiError, table, currentRow, files, generating, onGenerate }: Props) {
  const [tab, setTab] = useState<Tab>("table");
  const [page, setPage] = useState(0);
  const problems = issues ?? [];
  const pages = table ? Math.max(1, Math.ceil(table.rows.length / PAGE_SIZE)) : 1;
  const safePage = Math.min(page, pages - 1);
  const rows = table ? table.rows.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE) : [];
  const file = tab === "verilog" ? files?.verilog : tab === "testbench" ? files?.testbench : undefined;

  return (
    <section aria-label="Results" className="flex h-full min-h-0 flex-col border-t border-ink-700 bg-ink-900">
      <div className="flex flex-wrap items-center gap-2 border-b border-ink-700 px-3 py-2">
        <button type="button" onClick={onGenerate} disabled={generating || problems.length > 0 || issues === null}
                className="flex items-center gap-1.5 rounded bg-signal px-3 py-1.5 text-sm font-medium text-ink-950 disabled:opacity-40">
          <Play size={14} aria-hidden /> {generating ? "Generating…" : "Generate"}
        </button>
        {(["table", "verilog", "testbench"] as Tab[]).map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} aria-pressed={tab === t}
                  className={`rounded px-2.5 py-1 text-sm ${tab === t ? "bg-ink-700 text-white" : "text-ink-300 hover:bg-ink-800"}`}>
            {t === "table" ? "Truth table" : t === "verilog" ? "Verilog" : "Testbench"}
          </button>
        ))}
        {file && (
          <button type="button" onClick={() => download(file)}
                  className="ml-auto flex items-center gap-1.5 rounded border border-ink-500 px-2.5 py-1 text-sm hover:bg-ink-800">
            <Download size={14} aria-hidden /> Download {file.filename}
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-auto p-3 text-sm">
        {apiError && <p role="alert" className="text-amber-400">{apiError}</p>}
        {!apiError && problems.length > 0 && (
          <ul role="alert" className="space-y-1 text-amber-400">
            {problems.map((p, i) => <li key={i}>{p.message}</li>)}
          </ul>
        )}
        {!apiError && issues !== null && problems.length === 0 && tab === "table" && table && (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full border-collapse font-mono text-xs">
                <thead>
                  <tr className="text-ink-300">
                    {table.input_names.map((n) => <th key={`i${n}`} className="px-2 py-1 text-left">{n}</th>)}
                    {table.output_names.map((n, i) => <th key={`o${n}${i}`} className="px-2 py-1 text-left text-signal">{n}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => {
                    const index = safePage * PAGE_SIZE + i;
                    return (
                      <tr key={index} className={index === currentRow ? "bg-ink-700" : ""}>
                        {r.inputs.map((b, j) => <td key={j} className="px-2 py-0.5">{b}</td>)}
                        {r.outputs.map((b, j) => (
                          <td key={j} className={`px-2 py-0.5 ${b ? "font-semibold text-signal" : "text-ink-300"}`}>{b}</td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {pages > 1 && (
              <div className="mt-2 flex items-center gap-2 text-ink-300">
                <button type="button" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}
                        className="rounded border border-ink-500 px-2 py-0.5 disabled:opacity-30">Previous</button>
                Page {safePage + 1} of {pages} ({table.rows.length} rows)
                <button type="button" disabled={safePage >= pages - 1} onClick={() => setPage(safePage + 1)}
                        className="rounded border border-ink-500 px-2 py-0.5 disabled:opacity-30">Next</button>
              </div>
            )}
          </>
        )}
        {!apiError && issues !== null && problems.length === 0 && tab === "table" && !table && (
          <p className="text-ink-300">This circuit has too many inputs for the live table. Press Generate for the files.</p>
        )}
        {!apiError && problems.length === 0 && tab !== "table" && (
          files ? (
            <>
              {files.stale && <p className="mb-2 text-amber-400">The circuit changed. Press Generate again to update these files.</p>}
              <pre className="whitespace-pre font-mono text-xs text-ink-100">{file?.code}</pre>
            </>
          ) : (
            <p className="text-ink-300">Press Generate to create the Verilog and the testbench.</p>
          )
        )}
      </div>
    </section>
  );
}

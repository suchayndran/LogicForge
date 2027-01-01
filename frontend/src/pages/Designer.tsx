import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Background, Controls, MiniMap, ReactFlow, ReactFlowProvider, addEdge,
  applyEdgeChanges, applyNodeChanges, useReactFlow,
  type Connection, type Edge, type EdgeChange, type NodeChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Copy, Redo2, Trash2, Undo2 } from "lucide-react";
import { api, type Issue, type TruthTable } from "../api";
import {
  GATES, duplicateSelection, flowToCircuit, freshId, makeNode, nameIssues,
  sortedByPosition, wouldCreateLoop, type LfData, type LfNode, type PaletteSpec,
} from "../circuit/model";
import { canRedo, canUndo, checkpoint, initHistory, redo, setPresent, undo, type History } from "../circuit/history";
import { PRESETS, type Preset } from "../circuit/presets";
import { useIcLibrary } from "../circuit/useIcLibrary";
import { DesignerContext, nodeTypes, type DesignerApi } from "../components/nodes";
import ResultsPanel, { type GeneratedFiles } from "../components/ResultsPanel";

const DRAG_TYPE = "application/logicforge";
const LIVE_LIMIT = 12; // most inputs for which the table updates live
const miniMapColor = () => "#38bdf8";

function Editor() {
  const [hist, setHist] = useState<History<Preset>>(() => initHistory(PRESETS["Half adder"]()));
  const { nodes, edges } = hist.present;
  const flow = useReactFlow();
  const wrapper = useRef<HTMLDivElement>(null);
  const chips = useIcLibrary();
  const [params, setParams] = useSearchParams();
  const handledAdd = useRef(false);

  const [issues, setIssues] = useState<Issue[] | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [tableState, setTableState] = useState<{ key: string; table: TruthTable } | null>(null);
  const [files, setFiles] = useState<(GeneratedFiles & { key: string }) | null>(null);
  const [generating, setGenerating] = useState(false);
  const latest = useRef(0);

  // ---- state changes (every user action goes through these) ----
  const mutate = useCallback((change: (p: Preset) => Preset, withCheckpoint = false) => {
    setHist((h) => {
      const base = withCheckpoint ? checkpoint(h) : h;
      return setPresent(base, change(base.present));
    });
  }, []);
  const checkpointNow = useCallback(() => setHist((h) => checkpoint(h)), []);

  const onNodesChange = useCallback(
    (changes: NodeChange<LfNode>[]) => mutate((p) => ({ ...p, nodes: applyNodeChanges(changes, p.nodes) })),
    [mutate],
  );
  const onEdgesChange = useCallback(
    (changes: EdgeChange[]) => mutate((p) => ({ ...p, edges: applyEdgeChanges(changes, p.edges) })),
    [mutate],
  );
  const onConnect = useCallback(
    (c: Connection) => mutate((p) => ({ ...p, edges: addEdge(c, p.edges) }), true),
    [mutate],
  );

  const isValidConnection = useCallback((c: Connection | Edge) => {
    const { source, target, targetHandle } = c;
    if (!source || !target) return false;
    const from = nodes.find((n) => n.id === source);
    const to = nodes.find((n) => n.id === target);
    if (!from || !to || from.data.kind === "output" || to.data.kind === "input") return false;
    if (edges.some((e) => e.target === target && e.targetHandle === targetHandle)) return false; // one wire per input
    // A chip holds several separate gates, so a chip-to-chip wire is not always a loop.
    // Loops through chips are caught by the backend check instead.
    const isChip = (id: string) => nodes.find((n) => n.id === id)?.data.kind === "ic";
    if (isChip(source) || isChip(target)) return true;
    const plain = edges.filter((e) => !isChip(e.source) && !isChip(e.target));
    return !wouldCreateLoop(plain, source, target);
  }, [nodes, edges]);

  const update = useCallback((id: string, patch: Partial<LfData>, withCheckpoint = false) => {
    mutate((p) => {
      const count = patch.inputCount;
      return {
        nodes: p.nodes.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } } : n)),
        // Fewer inputs: drop wires that were plugged into the removed ones.
        edges: count === undefined ? p.edges
          : p.edges.filter((e) => e.target !== id || Number(e.targetHandle?.split("-")[1]) < count),
      };
    }, withCheckpoint);
  }, [mutate]);

  const addNode = useCallback((spec: PaletteSpec, at?: { x: number; y: number }) => {
    const rect = wrapper.current?.getBoundingClientRect();
    const position = at ?? (rect
      ? flow.screenToFlowPosition({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 })
      : { x: 100, y: 100 });
    mutate((p) => ({ ...p, nodes: [...p.nodes, makeNode(freshId(p.nodes), spec, position, p.nodes)] }), true);
  }, [flow, mutate]);

  // "Place in the designer" on the chip page arrives here as /designer?add=7400.
  useEffect(() => {
    const part = params.get("add");
    if (!part || handledAdd.current || !chips.byPart[part]) return;
    handledAdd.current = true;
    addNode({ kind: "ic", part });
    setParams({}, { replace: true });
  }, [params, chips.byPart, addNode, setParams]);

  const deleteSelected = useCallback(() => {
    mutate((p) => {
      const gone = new Set(p.nodes.filter((n) => n.selected).map((n) => n.id));
      return {
        nodes: p.nodes.filter((n) => !gone.has(n.id)),
        edges: p.edges.filter((e) => !e.selected && !gone.has(e.source) && !gone.has(e.target)),
      };
    }, true);
  }, [mutate]);

  const duplicate = useCallback(() => mutate((p) => duplicateSelection(p.nodes, p.edges), true), [mutate]);
  const loadPreset = (name: string) => {
    if (!PRESETS[name]) return;
    setHist((h) => setPresent(checkpoint(h), PRESETS[name]()));
  };

  // ---- talking to the backend ----
  const circuit = useMemo(() => flowToCircuit(nodes, edges), [nodes, edges]);
  const key = JSON.stringify(circuit);

  useEffect(() => {
    const local = nameIssues(circuit);
    const timer = setTimeout(async () => {
      const token = ++latest.current;
      try {
        const checked = await api.validate(circuit);
        if (token !== latest.current) return;
        const all = [...local, ...checked.issues];
        setIssues(all);
        setApiError(null);
        if (all.length === 0 && circuit.inputs.length <= LIVE_LIMIT) {
          const table = await api.truthTable(circuit);
          if (token === latest.current) setTableState({ key, table });
        } else {
          setTableState(null);
        }
      } catch (e) {
        if (token === latest.current) setApiError(e instanceof Error ? e.message : "Something went wrong.");
      }
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const generate = async () => {
    setGenerating(true);
    try {
      const [verilog, testbench] = await Promise.all([api.verilog(circuit), api.testbench(circuit)]);
      setFiles({ verilog, testbench, stale: false, key });
      setApiError(null);
    } catch (e) {
      setApiError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setGenerating(false);
    }
  };

  // Live output values: look up the table row that matches the switches.
  const table = tableState && tableState.key === key ? tableState.table : null;
  const bits = sortedByPosition(nodes, "input").map((n) => (n.data.value ? 1 : 0));
  const currentRow = table && table.rows.length === 2 ** bits.length ? bits.reduce<number>((a, b) => a * 2 + b, 0) : null;
  const outputValues = useMemo(() => {
    const values: Record<string, number | null> = {};
    if (table && currentRow !== null) table.output_names.forEach((n, i) => { values[n] = table.rows[currentRow].outputs[i]; });
    return values;
  }, [table, currentRow]);

  const designerApi: DesignerApi = useMemo(
    () => ({ update, checkpoint: checkpointNow, outputValues, ics: chips.byPart }),
    [update, checkpointNow, outputValues, chips.byPart],
  );

  const onDrop = (event: React.DragEvent) => {
    event.preventDefault();
    const raw = event.dataTransfer.getData(DRAG_TYPE);
    if (!raw) return;
    addNode(JSON.parse(raw) as PaletteSpec, flow.screenToFlowPosition({ x: event.clientX, y: event.clientY }));
  };

  const paletteButton = (label: string, spec: PaletteSpec) => (
    <button key={label} type="button" draggable aria-label={`Add ${label}`}
            onClick={() => addNode(spec)}
            onDragStart={(e) => { e.dataTransfer.setData(DRAG_TYPE, JSON.stringify(spec)); e.dataTransfer.effectAllowed = "move"; }}
            className="shrink-0 rounded border border-ink-500 bg-ink-800 px-2.5 py-1.5 text-sm hover:border-signal">
      {label}
    </button>
  );
  const toolButton = "flex items-center gap-1.5 rounded border border-ink-500 px-2.5 py-1.5 text-sm hover:bg-ink-800 disabled:opacity-30";
  const anySelected = nodes.some((n) => n.selected) || edges.some((e) => e.selected);

  return (
    <DesignerContext.Provider value={designerApi}>
      <div className="flex h-[calc(100vh-3rem)] min-h-[560px] flex-col md:h-[calc(100vh-5rem)]">
        <h1 className="sr-only">Circuit Designer</h1>
        <div className="flex flex-wrap items-center gap-2 pb-2">
          <div className="flex gap-1.5 overflow-x-auto" role="group" aria-label="Components">
            {paletteButton("INPUT", { kind: "input" })}
            {GATES.map((g) => paletteButton(g.type, { kind: "gate", gate: g.type }))}
            {paletteButton("OUTPUT", { kind: "output" })}
          </div>
          <select aria-label="Add a chip" value="" disabled={chips.list.length === 0}
                  onChange={(e) => { if (e.target.value) addNode({ kind: "ic", part: e.target.value }); }}
                  className="rounded border border-ink-500 bg-ink-900 px-2 py-1.5 text-sm text-ink-100 disabled:opacity-40">
            <option value="">{chips.loading ? "Chips (loading…)" : chips.list.length ? "Add a chip…" : "Chips (unavailable)"}</option>
            {chips.list.map((c) => <option key={c.part} value={c.part}>{c.part} {c.name}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-2 pb-2" role="toolbar" aria-label="Actions">
          <button type="button" className={toolButton} disabled={!canUndo(hist)} onClick={() => setHist(undo)}>
            <Undo2 size={14} aria-hidden /> Undo
          </button>
          <button type="button" className={toolButton} disabled={!canRedo(hist)} onClick={() => setHist(redo)}>
            <Redo2 size={14} aria-hidden /> Redo
          </button>
          <button type="button" className={toolButton} disabled={!anySelected} onClick={duplicate}>
            <Copy size={14} aria-hidden /> Duplicate
          </button>
          <button type="button" className={toolButton} disabled={!anySelected} onClick={deleteSelected}>
            <Trash2 size={14} aria-hidden /> Delete
          </button>
          <label className="ml-auto flex items-center gap-2 text-sm text-ink-300">
            Example
            <select className="rounded border border-ink-500 bg-ink-900 px-2 py-1.5 text-ink-100"
                    value="" onChange={(e) => loadPreset(e.target.value)}>
              <option value="" disabled>Choose…</option>
              {Object.keys(PRESETS).map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
        </div>

        <div ref={wrapper} className="min-h-0 flex-[3] rounded border border-ink-700"
             onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; }} onDrop={onDrop}>
          <ReactFlow
            nodes={nodes} edges={edges} nodeTypes={nodeTypes}
            onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect}
            isValidConnection={isValidConnection}
            onNodeDragStart={checkpointNow}
            onBeforeDelete={async () => { checkpointNow(); return true; }}
            defaultEdgeOptions={{ style: { stroke: "#38bdf8", strokeWidth: 2 } }}
            colorMode="dark" fitView deleteKeyCode={["Backspace", "Delete"]}
          >
            <Background />
            <Controls />
            <MiniMap pannable zoomable nodeColor={miniMapColor} />
          </ReactFlow>
        </div>

        <div className="min-h-[180px] flex-[2]">
          <ResultsPanel
            issues={issues} apiError={apiError} table={table} currentRow={currentRow} generating={generating}
            files={files ? { verilog: files.verilog, testbench: files.testbench, stale: files.key !== key } : null}
            onGenerate={generate}
          />
        </div>
      </div>
    </DesignerContext.Provider>
  );
}

export default function Designer() {
  return (
    <ReactFlowProvider>
      <Editor />
    </ReactFlowProvider>
  );
}

import {
  LayoutDashboard, CircuitBoard, Sigma, Table2, FileCode2,
  Activity, Cpu, FolderOpen, BookOpen,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  path: string;
  label: string;
  icon: LucideIcon;
  /** The build stage in which this page becomes functional. */
  stage: number;
  summary: string;
  /** True once the page really works. */
  ready?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { path: "/", label: "Dashboard", icon: LayoutDashboard, stage: 9, summary: "Recent projects, example circuits and project statistics." },
  { path: "/designer", label: "Circuit Designer", icon: CircuitBoard, stage: 5, ready: true, summary: "Drag gates onto a canvas and wire them together." },
  { path: "/expressions", label: "Boolean Expressions", icon: Sigma, stage: 3, summary: "Type equations such as Y = (A & B) | C and see the circuit." },
  { path: "/truth-table", label: "Truth Table", icon: Table2, stage: 2, summary: "Every input combination and the outputs it produces." },
  { path: "/verilog", label: "Verilog Editor", icon: FileCode2, stage: 4, summary: "Generated Verilog and testbench, ready to download." },
  { path: "/simulation", label: "Simulation", icon: Activity, stage: 7, summary: "Run Icarus Verilog and view real waveforms." },
  { path: "/ic-library", label: "IC Library", icon: Cpu, stage: 6, ready: true, summary: "7400-series chips with their pin layouts." },
  { path: "/projects", label: "Projects", icon: FolderOpen, stage: 9, summary: "Save, open, rename and delete circuits." },
  { path: "/docs", label: "Docs and Settings", icon: BookOpen, stage: 10, summary: "How LogicForge works and what it does not do yet." },
];

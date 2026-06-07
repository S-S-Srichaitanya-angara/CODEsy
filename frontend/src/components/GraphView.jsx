import { useMemo, useState, useCallback, useEffect, memo } from "react";
import ReactFlow, {
  Background,
  Controls,
  MarkerType,
  Position,
  useReactFlow,
  ReactFlowProvider,
} from "reactflow";
import "reactflow/dist/style.css";

// ─────────────────────────────────────────
//  LINE CLASSIFIER
// ─────────────────────────────────────────
/**
 * Identifies the Python construct of a given line using prefix matching and regex.
 * Used to determine node styling and icon representation in the graph.
 */
function classifyLine(line = "") {
  const t = line.trim();
  if (!t) return "empty";
  if (t.startsWith("def "))                                     return "function";
  if (t.startsWith("class "))                                    return "class";
  if (t.startsWith("return "))                                   return "return";
  if (t.startsWith("if ") || t.startsWith("elif "))              return "condition";
  if (t.startsWith("else:"))                                     return "condition";
  if (t.startsWith("for ") || t.startsWith("while "))            return "loop";
  if (t.startsWith("print("))                                    return "print";
  if (t.startsWith("try:") || t.startsWith("except"))            return "error";
  if (t.startsWith("raise "))                                    return "error";
  if (t.startsWith("break") || t.startsWith("continue"))         return "control";
  if (/(?<![=!<>])=(?!=)/.test(t) && !t.startsWith("="))         return "assign";
  return "statement";
}

// ─────────────────────────────────────────
//  NODE STYLES MAP
// ─────────────────────────────────────────
/**
 * Visual configuration for each line type.
 * Defines colors, icons, and labels used in the NodeCard and Legend components.
 */
const NS = {
  function:  { icon: "ƒ",  color: "#a78bfa", bg: "rgba(167,139,250,0.10)", border: "#a78bfa55", label: "function"   },
  class:     { icon: "◈",  color: "#f472b6", bg: "rgba(244,114,182,0.10)", border: "#f472b655", label: "class"      },
  return:    { icon: "↩",  color: "#34d399", bg: "rgba(52,211,153,0.10)",  border: "#34d39955", label: "return"     },
  condition: { icon: "◇",  color: "#fbbf24", bg: "rgba(251,191,36,0.10)",  border: "#fbbf2455", label: "condition"  },
  loop:      { icon: "↺",  color: "#38bdf8", bg: "rgba(56,189,248,0.10)",  border: "#38bdf855", label: "loop"       },
  print:     { icon: "▸",  color: "#4ade80", bg: "rgba(74,222,128,0.10)",  border: "#4ade8055", label: "print"      },
  error:     { icon: "⚠",  color: "#f87171", bg: "rgba(248,113,113,0.10)", border: "#f8717155", label: "try/except" },
  control:   { icon: "⤷",  color: "#fb923c", bg: "rgba(251,146,60,0.10)",  border: "#fb923c55", label: "control"    },
  assign:    { icon: "←",  color: "#cbd5e1", bg: "rgba(203,213,225,0.06)", border: "#cbd5e122", label: "assign"     },
  statement: { icon: "·",  color: "#94a3b8", bg: "rgba(148,163,184,0.06)", border: "#94a3b822", label: "statement"  },
  empty:     { icon: " ",  color: "#475569", bg: "transparent",            border: "transparent", label: ""         },
};

// ─────────────────────────────────────────
//  HELPERS
// ─────────────────────────────────────────
/**
 * Compares two memory states to find keys that were added or modified.
 * Used for highlighting changed variables in the UI.
 */
function getChangedKeys(prev, curr) {
  if (!prev) return new Set(Object.keys(curr || {}));
  const changed = new Set();
  const all = new Set([...Object.keys(prev), ...Object.keys(curr || {})]);
  all.forEach(k => {
    if (JSON.stringify(prev[k]) !== JSON.stringify((curr || {})[k])) changed.add(k);
  });
  return changed;
}

/**
 * Transforms flat execution steps into a node-edge graph structure.
 * Maps code lines to unique nodes and identifies control flow edges.
 */
function buildGraph(steps) {
  const lineToId   = {};
  const nodes      = [];
  const edges      = [];
  const edgeSet    = new Set();
  const stepToNode = [];

  steps.forEach((step, i) => {
    const line = step.line?.trim() || "";
    if (!line) { stepToNode.push(null); return; }

    if (!(line in lineToId)) {
      const id = String(nodes.length);
      lineToId[line] = id;
      nodes.push({ id, line, lineNumber: step.lineNumber });
    }
    stepToNode.push(lineToId[line]);

    if (i > 0) {
      const from = stepToNode[i - 1];
      const to   = stepToNode[i];
      if (from == null || to == null) return;
      const key = `${from}->${to}`;
      if (!edgeSet.has(key)) {
        edgeSet.add(key);
        // A back-edge is detected if the target node ID is less than or equal to source ID
        edges.push({ from, to, isBackEdge: Number(to) <= Number(from) });
      }
    }
  });

  return { nodes, edges, stepToNode };
}

/* Layout constants for the grid-based node positioning */
const COLS  = 3;
const COL_W = 280;
const ROW_H = 175;

/**
 * Assigns X and Y coordinates to nodes based on a fixed-width grid layout.
 */
function computeLayout(nodes) {
  return nodes.map((node, i) => ({
    ...node,
    displayNum: i + 1,
    position: {
      x: (i % COLS) * COL_W,
      y: Math.floor(i / COLS) * ROW_H,
    },
  }));
}

// ─────────────────────────────────────────
//  MEMORY BADGES  (memoized)
// ─────────────────────────────────────────
/**
 * Renders small badges for each variable in the current node's scope.
 * Highlights variables that changed in the most recent execution step.
 */
const MemoryBadges = memo(function MemoryBadges({ memory, changedKeys }) {
  const entries = Object.entries(memory || {});
  if (!entries.length) return null;
  return (
    <div style={{
      marginTop:  "7px",
      paddingTop: "6px",
      borderTop:  "1px solid rgba(255,255,255,0.06)",
      display:    "flex",
      flexWrap:   "wrap",
      gap:        "4px",
    }}>
      {entries.map(([k, v]) => {
        const ch = changedKeys.has(k);
        const display = Array.isArray(v)
          ? `[${v.join(", ")}]`
          : typeof v === "object" && v !== null ? "{…}" : String(v);
        return (
          <div key={k} style={{
            display:      "flex",
            alignItems:   "center",
            gap:          "3px",
            padding:      "2px 6px",
            borderRadius: "5px",
            background:   ch ? "rgba(251,191,36,0.15)" : "rgba(255,255,255,0.04)",
            border:       `1px solid ${ch ? "#f59e0b88" : "#ffffff10"}`,
            transition:   "all 0.2s",
          }}>
            {ch && (
              <div style={{
                width: "5px", height: "5px",
                borderRadius: "50%", background: "#f59e0b", flexShrink: 0,
              }} />
            )}
            <span style={{
              fontFamily: "monospace", fontSize: "10px",
              color:      ch ? "#fbbf24" : "#64748b",
              fontWeight: ch ? 700 : 400,
            }}>{k}</span>
            <span style={{ fontSize: "10px", color: "#334155" }}>=</span>
            <span style={{
              fontFamily:   "monospace", fontSize: "10px",
              color:        ch ? "#fde68a" : "#475569",
              fontWeight:   ch ? 700 : 400,
              maxWidth:     "55px",
              overflow:     "hidden",
              textOverflow: "ellipsis",
              whiteSpace:   "nowrap",
            }}>{display}</span>
          </div>
        );
      })}
    </div>
  );
});

// ─────────────────────────────────────────
//  NODE CARD  (memoized)
// ─────────────────────────────────────────
/**
 * The custom internal UI for a ReactFlow node.
 * Includes the type badge, execution number, source code line, and local memory.
 */
const NodeCard = memo(function NodeCard({ node, isActive, isPast, memory, changedKeys }) {
  const ns       = NS[node.type] || NS.statement;
  const dotColor = isActive ? "#3b82f6" : isPast ? "#22c55e" : "#334155";
  const hasMem   = Object.keys(memory || {}).length > 0;

  if (node.type === "empty") return null;

  return (
    <div style={{ minWidth: "130px", maxWidth: "210px" }}>
      {/* Row 1: type badge + number + pulse animation */}
      <div style={{
        display:        "flex",
        alignItems:     "center",
        justifyContent: "space-between",
        marginBottom:   "7px",
      }}>
        <div style={{
          display:      "flex",
          alignItems:   "center",
          gap:          "4px",
          background:   ns.bg,
          border:       `1px solid ${ns.border}`,
          borderRadius: "6px",
          padding:      "2px 8px",
        }}>
          <span style={{ fontSize: "11px", color: ns.color }}>{ns.icon}</span>
          <span style={{
            fontSize:      "9px",
            fontWeight:    700,
            color:         ns.color,
            textTransform: "uppercase",
            letterSpacing: "0.5px",
          }}>{ns.label}</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
          <div style={{
            width:          "20px",
            height:         "20px",
            borderRadius:   "50%",
            background:     dotColor,
            display:        "flex",
            alignItems:     "center",
            justifyContent: "center",
            fontSize:       "9px",
            fontWeight:     700,
            color:          "#fff",
          }}>{node.displayNum}</div>
          {isActive && (
            <div style={{
              width:        "7px",
              height:       "7px",
              borderRadius: "50%",
              background:   "#3b82f6",
              boxShadow:    "0 0 8px #3b82f6",
              animation:    "pulse 1.4s ease-in-out infinite",
            }} />
          )}
        </div>
      </div>

      {/* Row 2: source line and line number */}
      <div style={{ display: "flex", alignItems: "flex-start", gap: "6px" }}>
        {node.lineNumber != null && (
          <span style={{
            fontFamily:  "monospace",
            fontSize:    "9px",
            color:       "#334155",
            paddingTop:  "6px",
            flexShrink:  0,
            userSelect:  "none",
          }}>L{node.lineNumber}</span>
        )}
        <div style={{
          fontFamily:   "monospace",
          fontSize:     "11px",
          lineHeight:   "1.5",
          color:        isActive ? "#f1f5f9" : isPast ? "#94a3b8" : "#475569",
          background:   "rgba(0,0,0,0.25)",
          borderRadius: "5px",
          padding:      "5px 8px",
          wordBreak:    "break-word",
          flex:         1,
        }}>{node.line}</div>
      </div>

      {/* Row 3: memory snapshots for active or previously executed nodes */}
      {(isActive || isPast) && hasMem && (
        <MemoryBadges
          memory={memory}
          changedKeys={isActive ? changedKeys : new Set()}
        />
      )}
    </div>
  );
});

// ─────────────────────────────────────────
//  LEGEND
// ─────────────────────────────────────────
/**
 * UI Guide describing the mapping of symbols and colors to code constructs.
 */
const Legend = memo(function Legend() {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 16px" }}>
      {[
        ["loop",      "↺ Loop"],
        ["condition", "◇ Condition"],
        ["function",  "ƒ Function"],
        ["assign",    "← Assign"],
        ["print",     "▸ Print"],
        ["return",    "↩ Return"],
        ["error",     "⚠ Try/Except"],
        ["control",   "⤷ Break/Continue"],
      ].map(([type, label]) => (
        <div key={type} style={{ display: "flex", alignItems: "center", gap: "5px" }}>
          <div style={{
            width: "7px", height: "7px",
            borderRadius: "50%", background: NS[type].color, flexShrink: 0,
          }} />
          <span style={{ fontSize: "11px", color: "#64748b" }}>{label}</span>
        </div>
      ))}
      <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
        <div style={{ width: "16px", borderTop: "2px dashed #f59e0b" }} />
        <span style={{ fontSize: "11px", color: "#64748b" }}>↩ Loop edge</span>
      </div>
    </div>
  );
});

// ─────────────────────────────────────────
//  STEP SLIDER
// ─────────────────────────────────────────
/**
 * Range input component that allows the user to seek through execution history.
 */
const StepSlider = memo(function StepSlider({ currentStep, total, onSeek }) {
  if (total === 0) return null;
  const pct = total > 1 ? (currentStep / (total - 1)) * 100 : 100;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%", padding: "0 4px" }}>
      <span style={{ fontSize: "10px", fontWeight: 600, color: "#334155", fontFamily: "monospace", flexShrink: 0 }}>1</span>
      <div style={{ flex: 1, position: "relative" }}>
        <div style={{
          position: "absolute", top: "50%", left: 0,
          transform: "translateY(-50%)",
          height: "4px", width: `${pct}%`,
          background: "linear-gradient(90deg, #3b82f6, #60a5fa)",
          borderRadius: "4px", pointerEvents: "none",
          transition: "width 0.1s", zIndex: 1,
        }} />
        <input
          type="range"
          min={0}
          max={Math.max(total - 1, 1)}
          value={currentStep}
          onChange={e => onSeek(Number(e.target.value))}
          style={{
            width: "100%", height: "4px",
            appearance: "none", WebkitAppearance: "none",
            background: "#1e293b", borderRadius: "4px",
            outline: "none", cursor: "pointer",
            position: "relative", zIndex: 2,
          }}
        />
      </div>
      <span style={{ fontSize: "10px", fontWeight: 600, color: "#334155", fontFamily: "monospace", flexShrink: 0 }}>{total}</span>
    </div>
  );
});

// ─────────────────────────────────────────
//  FLOATING CONTROLS (fullscreen only)
// ─────────────────────────────────────────
/**
 * Overlay controls used in the fullscreen visualization mode.
 */
const FloatingControls = memo(function FloatingControls({
  onRun, onFirst, onPrev, onNext, onLast, onSeek,
  loading, hasSteps, currentStep, total,
}) {
  const isFirst = !hasSteps || currentStep === 0;
  const isLast  = !hasSteps || currentStep === total - 1;
  const nav = (disabled) => ({
    background:   disabled ? "#1e293b" : "linear-gradient(135deg,#3b82f6,#2563eb)",
    color:        disabled ? "#475569" : "#fff",
    border:       "1px solid #1e293b", padding: "8px 14px",
    borderRadius: "9px", fontWeight: 600, fontSize: "13px",
    cursor:       disabled ? "not-allowed" : "pointer", transition: "all 0.15s",
  });

  return (
    <div style={{
      position: "absolute", bottom: "24px", left: "50%",
      transform: "translateX(-50%)",
      display: "flex", flexDirection: "column", alignItems: "center", gap: "10px",
      background: "rgba(7,13,26,0.93)", backdropFilter: "blur(16px)",
      border: "1px solid #1e293b", borderRadius: "14px",
      padding: "12px 20px", zIndex: 20,
      boxShadow: "0 8px 40px rgba(0,0,0,0.6)",
      minWidth: "420px",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: "8px", whiteSpace: "nowrap" }}>
        <button onClick={onRun} disabled={loading} style={{
          background:   loading ? "#14532d" : "linear-gradient(135deg,#22c55e,#16a34a)",
          color: "#fff", border: "none", padding: "8px 20px", borderRadius: "9px",
          fontWeight: 700, fontSize: "13px",
          cursor: loading ? "not-allowed" : "pointer",
          boxShadow: "0 2px 12px rgba(34,197,94,0.25)", minWidth: "78px",
        }}>{loading ? "⏳" : "▶ Run"}</button>
        <div style={{ width: "1px", height: "24px", background: "#1e293b" }} />
        <button onClick={onFirst} disabled={isFirst} style={nav(isFirst)} title="First">⏮</button>
        <button onClick={onPrev}  disabled={isFirst} style={nav(isFirst)}>◀ Prev</button>
        <div style={{
          background: "#0c1525", border: "1px solid #1e293b",
          borderRadius: "8px", padding: "6px 14px",
          fontSize: "12px", fontWeight: 600,
          color: hasSteps ? "#94a3b8" : "#334155",
          minWidth: "72px", textAlign: "center",
        }}>
          {hasSteps ? `${currentStep + 1} / ${total}` : "— / —"}
        </div>
        <button onClick={onNext} disabled={isLast} style={nav(isLast)}>Next ▶</button>
        <button onClick={onLast} disabled={isLast} style={nav(isLast)} title="Last">⏭</button>
      </div>
      {hasSteps && (
        <div style={{ width: "100%" }}>
          <StepSlider currentStep={currentStep} total={total} onSeek={onSeek} />
        </div>
      )}
    </div>
  );
});

// ─────────────────────────────────────────
//  GRAPH CANVAS INNER (needs ReactFlowProvider above it)
// ─────────────────────────────────────────
/**
 * Component that consumes the ReactFlow context to render the graph and handle view-fitting.
 */
function GraphCanvasInner({
  rfNodes, rfEdges, hasSteps, isFullscreen,
  onRun, onFirst, onPrev, onNext, onLast, onSeek,
  loading, currentStep, totalSteps,
}) {
  const { fitView } = useReactFlow();

  // Re-centers the viewport when the layout or fullscreen state changes
  useEffect(() => {
    if (!hasSteps) return;
    const t = setTimeout(() => fitView({ padding: 0.3, duration: 300 }), 50);
    return () => clearTimeout(t);
  }, [isFullscreen, hasSteps, fitView]);

  return (
    <div style={{ flex: 1, minHeight: 0, position: "relative" }}>
      {!hasSteps ? (
        <div style={{
          height:          "100%",
          display:         "flex",
          flexDirection:   "column",
          alignItems:      "center",
          justifyContent:  "center",
          gap:             "10px",
        }}>
          <div style={{ fontSize: "36px", opacity: 0.08 }}>◈</div>
          <div style={{ color: "#334155", fontSize: "13px", fontFamily: "monospace" }}>
            Run code to visualize execution flow
          </div>
        </div>
      ) : (
        <ReactFlow
          nodes={rfNodes}
          edges={rfEdges}
          fitView
          fitViewOptions={{ padding: 0.3 }}
          nodesDraggable
          nodesConnectable={false}
          elementsSelectable={false}
          style={{ background: "transparent" }}
        >
          <Controls style={{ background: "#0c1525", border: "1px solid #1e293b" }} />
          <Background color="#0f172a" gap={24} size={1} />
        </ReactFlow>
      )}

      {isFullscreen && (
        <FloatingControls
          onRun={onRun} onFirst={onFirst} onPrev={onPrev}
          onNext={onNext} onLast={onLast} onSeek={onSeek}
          loading={loading}
          hasSteps={hasSteps} currentStep={currentStep} total={totalSteps}
        />
      )}

      {/* Scoped CSS for slider and pulse animations */}
      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50%       { opacity: 0.4; transform: scale(1.5); }
        }
        input[type=range]::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: 16px; height: 16px; border-radius: 50%;
          background: linear-gradient(135deg, #3b82f6, #2563eb);
          border: 2px solid #0c1525;
          box-shadow: 0 0 8px rgba(59,130,246,0.5);
          cursor: pointer; transition: transform 0.15s;
          position: relative; z-index: 3;
        }
        input[type=range]::-webkit-slider-thumb:hover { transform: scale(1.25); }
        input[type=range]::-moz-range-thumb {
          width: 16px; height: 16px; border-radius: 50%;
          background: linear-gradient(135deg, #3b82f6, #2563eb);
          border: 2px solid #0c1525;
          box-shadow: 0 0 8px rgba(59,130,246,0.5); cursor: pointer;
        }
        input[type=range]::-webkit-slider-runnable-track { background: transparent; }
      `}</style>
    </div>
  );
}

// ─────────────────────────────────────────
//  GRAPH CANVAS (provides ReactFlowProvider)
// ─────────────────────────────────────────
function GraphCanvas(props) {
  return (
    <ReactFlowProvider>
      <GraphCanvasInner {...props} />
    </ReactFlowProvider>
  );
}

// ─────────────────────────────────────────
//  MAIN EXPORT
// ─────────────────────────────────────────
export default function GraphView({
  steps, currentStep,
  onRun, onNext, onPrev, onFirst, onLast, onSeek, loading,
}) {
  const [isFullscreen, setIsFullscreen] = useState(false);

  const handleExitFullscreen  = useCallback(() => setIsFullscreen(false), []);
  const handleEnterFullscreen = useCallback(() => setIsFullscreen(true),  []);

  // Orchestrates the transformation of raw steps into interactive ReactFlow elements
  const { rfNodes, rfEdges } = useMemo(() => {
    if (!steps.length) return { rfNodes: [], rfEdges: [] };

    const { nodes, edges, stepToNode } = buildGraph(steps);
    const laidOut      = computeLayout(nodes);
    const activeNodeId = stepToNode[currentStep] ?? null;

    // Determines nodes that have been executed prior to the current step
    const lastVisitIndex = {};
    stepToNode.forEach((nid, i) => { if (nid != null) lastVisitIndex[nid] = i; });
    const pastNodeIds = new Set(
      stepToNode
        .slice(0, currentStep)
        .filter(nid => nid != null && nid !== activeNodeId && lastVisitIndex[nid] < currentStep)
    );

    // Calculates memory diffs per node to identify variable changes at specific execution points
    const memAtStep  = steps.map(s => s.memory || {});
    const memMap     = {};
    const changedMap = {};
    steps.forEach((step, i) => {
      if (i > currentStep) return;
      const nid = stepToNode[i];
      if (nid == null) return;
      let prevMem = null;
      for (let j = i - 1; j >= 0; j--) {
        if (stepToNode[j] === nid) { prevMem = memAtStep[j]; break; }
      }
      changedMap[nid] = getChangedKeys(prevMem, memAtStep[i]);
      memMap[nid]     = memAtStep[i];
    });

    // Maps processed node data into ReactFlow node definitions
    const rfNodes = laidOut
      .filter(node => classifyLine(node.line) !== "empty")
      .map(node => {
        const type     = classifyLine(node.line);
        const ns       = NS[type] || NS.statement;
        const isActive = node.id === activeNodeId;
        const isPast   = pastNodeIds.has(node.id);

        return {
          id:             node.id,
          position:       node.position,
          sourcePosition: Position.Bottom,
          targetPosition: Position.Top,
          data: {
            label: (
              <NodeCard
                node={{ ...node, type }}
                isActive={isActive}
                isPast={isPast}
                memory={memMap[node.id] || {}}
                changedKeys={changedMap[node.id] || new Set()}
              />
            ),
          },
          style: {
            background:   isActive
              ? "linear-gradient(135deg,rgba(59,130,246,0.18),rgba(37,99,235,0.08))"
              : isPast ? ns.bg : "#0c1525",
            border:       isActive
              ? "1.5px solid #3b82f6"
              : isPast ? `1px solid ${ns.border}` : "1px solid #1e293b",
            borderRadius: "10px",
            padding:      "10px",
            boxShadow:    isActive
              ? "0 0 22px rgba(59,130,246,0.22)"
              : isPast ? `0 0 6px ${ns.border}` : "none",
            transition:   "all 0.25s",
          },
        };
      });

    // Logic for identifying and styling active transitions and logic paths
    const activeFrom = currentStep > 0 ? (stepToNode[currentStep - 1] ?? null) : null;
    const activeTo   = activeNodeId;

    const rfEdges = edges.map((e, i) => {
      const isActive = e.from === activeFrom && e.to === activeTo;
      const isPast   = !isActive && pastNodeIds.has(e.from) && pastNodeIds.has(e.to);
      const fromNode = laidOut.find(n => n.id === e.from);
      const fromType = classifyLine(fromNode?.line || "");
      const isCond   = fromType === "condition";

      let edgeLabel;
      if (e.isBackEdge) {
        edgeLabel = "↩ loop";
      } else if (isCond) {
        const condStepIndex = steps.findIndex((_, idx) => stepToNode[idx] === e.from);
        const nextNodeId    = condStepIndex !== -1 ? stepToNode[condStepIndex + 1] : null;
        edgeLabel           = e.to === nextNodeId ? "true" : "false";
      }

      return {
        id:       `e${i}`,
        source:   e.from,
        target:   e.to,
        animated: isActive,
        type:     e.isBackEdge ? "smoothstep" : "default",
        label:    edgeLabel,
        labelStyle: {
          fill:       e.isBackEdge ? "#f59e0b" : "#fbbf24",
          fontSize:   "10px",
          fontWeight: 700,
        },
        labelBgStyle: { fill: "#070d1a", fillOpacity: 0.9 },
        style: e.isBackEdge ? {
          stroke:          isActive ? "#f59e0b" : "#f59e0b44",
          strokeWidth:     isActive ? 2.5 : 1.5,
          strokeDasharray: "5 4",
        } : {
          stroke:      isActive ? "#3b82f6" : isPast ? "#22c55e55" : "#1e293b",
          strokeWidth: isActive ? 2.5 : 1.5,
        },
        markerEnd: {
          type:  MarkerType.ArrowClosed,
          color: e.isBackEdge
            ? (isActive ? "#f59e0b" : "#f59e0b44")
            : isActive ? "#3b82f6" : isPast ? "#22c55e55" : "#334155",
        },
      };
    });

    return { rfNodes, rfEdges };
  }, [steps, currentStep]);

  const hasSteps = steps.length > 0;

  const canvasProps = {
    rfNodes, rfEdges, hasSteps,
    onRun, onFirst, onPrev, onNext, onLast, onSeek,
    loading, currentStep, totalSteps: steps.length,
  };

  // ── FULLSCREEN VIEW ──
  if (isFullscreen) {
    return (
      <div style={{
        position:      "fixed",
        inset:         0,
        zIndex:        1000,
        background:    "#070d1a",
        display:       "flex",
        flexDirection: "column",
      }}>
        <div style={{
          display:        "flex",
          alignItems:     "flex-start",
          justifyContent: "space-between",
          padding:        "14px 24px",
          flexShrink:     0,
          borderBottom:   "1px solid #0f172a",
          background:     "rgba(7,13,26,0.97)",
        }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <span style={{
              fontSize:      "11px",
              fontWeight:    700,
              letterSpacing: "1.5px",
              textTransform: "uppercase",
              color:         "#334155",
            }}>Execution Graph</span>
            <Legend />
          </div>
          <button onClick={handleExitFullscreen} style={{
            background:   "#0c1525",
            border:       "1px solid #1e293b",
            color:        "#475569",
            borderRadius: "8px",
            padding:      "6px 14px",
            fontSize:     "12px",
            cursor:       "pointer",
            flexShrink:   0,
          }}>✕ Exit</button>
        </div>
        <GraphCanvas {...canvasProps} isFullscreen={true} />
      </div>
    );
  }

  // ── NORMAL VIEW ──
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column" }}>
      {/* View Toolbar with step information and toggle */}
      <div style={{
        display:        "flex",
        alignItems:     "center",
        justifyContent: "space-between",
        marginBottom:   "6px",
        flexShrink:     0,
      }}>
        {hasSteps ? (
          <div style={{
            background:   "#0c1525",
            border:       "1px solid #1e293b",
            borderRadius: "7px",
            padding:      "3px 10px",
            fontSize:     "11px",
            fontWeight:   600,
            color:        "#64748b",
            fontFamily:   "monospace",
          }}>
            step <span style={{ color: "#3b82f6" }}>{currentStep + 1}</span>
            <span style={{ color: "#334155" }}> / {steps.length}</span>
          </div>
        ) : (
          <div />
        )}

        <button onClick={handleEnterFullscreen} style={{
          background:   "#0c1525",
          border:       "1px solid #1e293b",
          color:        "#475569",
          borderRadius: "7px",
          padding:      "4px 10px",
          fontSize:     "11px",
          cursor:       "pointer",
        }}>⛶ Fullscreen</button>
      </div>

      <GraphCanvas {...canvasProps} isFullscreen={false} />
    </div>
  );
}

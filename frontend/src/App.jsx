import { useState } from "react";
import CodeEditor from "./components/CodeEditor";
import Controls from "./components/Controls";
import StepViewer from "./components/StepViewer";
import MemoryPanel from "./components/MemoryPanel";
import OutputConsole from "./components/OutputConsole";
import GraphView from "./components/GraphView";
import { executeCode } from "./services/api";
import "./styles.css";

export default function App() {
  // Raw Python source kept in sync with the Monaco editor
  const [code, setCode] = useState("# Write your Python code here; For Example:\nx = 4\nprint(x)\n");

  // Flat array of step snapshots returned by the backend executor
  const [steps, setSteps] = useState([]);

  // Index into `steps` — drives every panel that shows per-step data
  const [currentStep, setCurrentStep] = useState(0);

  // Holds a backend error object or a client-side message string; null = no error
  const [error, setError] = useState(null);

  // True only while the fetch is in-flight — locks the editor and disables controls
  const [isRunning, setIsRunning] = useState(false);

  // Convenience alias: the snapshot for the currently selected step (or null before first run)
  const current = steps[currentStep] || null;

  // ── Run ────────────────────────────────────────────────────────────────────
  const run = async () => {
    setIsRunning(true);
    try {
      const res = await executeCode(code);
      setSteps(res.steps || []);
      setError(res.error || null);
      setCurrentStep(0); // Always start playback from the first step after a new run
    } catch (err) {
      // Network / server failure — surface a human-readable message
      setError("Execution failed. Please check your connection.");
      setSteps([]);
    } finally {
      setIsRunning(false);
    }
  };

  // ── Reset ──────────────────────────────────────────────────────────────────
  // Restores the editor to the default example and clears all execution state
  const reset = () => {
    setCode("# Write your Python code here");
    setSteps([]);
    setError(null);
    setCurrentStep(0);
  };

  // ── Step navigation ────────────────────────────────────────────────────────
  // Guards prevent navigation when no steps exist or the boundary is reached.

  const next = () => {
    if (steps.length === 0) return;
    setCurrentStep((s) => Math.min(s + 1, steps.length - 1)); // Clamp to last step
  };

  const prev = () => {
    if (steps.length === 0) return;
    setCurrentStep((s) => Math.max(s - 1, 0)); // Clamp to first step
  };

  const goFirst = () => { if (steps.length > 0) setCurrentStep(0); };
  const goLast  = () => { if (steps.length > 0) setCurrentStep(steps.length - 1); };

  // ── Editor change handler ──────────────────────────────────────────────────
  const handleCodeChange = (newCode) => {
    setCode(newCode);
    // Any edit invalidates the previous run — wipe steps so the UI doesn't show
    // stale highlights or memory state against the newly edited source.
    if (steps.length > 0) {
      setSteps([]);
      setCurrentStep(0);
      setError(null);
    }
  };

  return (
    <div className="grid-container">

      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <div className="header">
        <div className="header-left">
          <div className="header-logo">
            <img src="/codev.svg" alt="logo" style={{ width: 28, height: 28, borderRadius: 8 }} />
          </div>
          <div>
            <div className="header-title">CODE(sy)</div>
            <div className="header-subtitle">Python Code Visualizer</div>
          </div>
        </div>
        <div className="header-name">CHAITANYA</div>
      </div>

      {/* ── Code editor (full width, tall) ──────────────────────────────────── */}
      <div className="panel col-span-10 row-span-3">
        <div className="panel-header">Code Editor</div>
        <div className="editor-wrapper">
          <CodeEditor
            code={code}
            setCode={handleCodeChange}
            currentLine={current?.lineNumber} // Highlights the active line in the editor
            readOnly={isRunning}              // Prevents edits while the backend is executing
          />
        </div>
      </div>

      {/* ── Graph visualization (left side, medium height) ───────────────────── */}
      <div className="panel col-span-3 row-span-2">
        <div className="panel-header">Graph Visualization</div>
        {/* GraphView receives all navigation callbacks so it can embed its own controls */}
        <GraphView
          steps={steps}
          currentStep={currentStep}
          onRun={run}
          onNext={next}
          onPrev={prev}
          onFirst={goFirst}
          onLast={goLast}
          onSeek={(step) => setCurrentStep(step)}
          onReset={reset}
          loading={isRunning}
        />
      </div>

      {/* ── Memory state + step log (centre, medium height) ─────────────────── */}
      <div className="panel col-span-4 row-span-2">
        <div className="panel-header">Memory State</div>
        {/* Shows the local variable snapshot for the selected step */}
        <MemoryPanel step={current} />
        <div className="panel-header" style={{ marginTop: '16px' }}>Step Execution</div>
        {/* Scrollable list of all steps; highlights the current one */}
        <StepViewer steps={steps} currentStep={currentStep} />
      </div>

      {/* ── Console output (right side, medium height) ───────────────────────── */}
      <div className="panel col-span-3 row-span-2">
        <div className="panel-header">Console Output</div>
        {/* Displays stdout accumulated up to the current step, plus any errors */}
        <OutputConsole step={current} steps={steps} error={error} />
      </div>

      {/* ── Playback controls (full-width footer bar) ────────────────────────── */}
      <div className="col-span-10 controls-bar">
        <Controls
          run={run}
          next={next}
          prev={prev}
          reset={reset}
          onFirst={goFirst}
          onLast={goLast}
          onSeek={(step) => setCurrentStep(step)} // Slider seek — jump to any step directly
          currentStep={currentStep}
          stepsLength={steps.length}
          loading={isRunning}
        />
      </div>

    </div>
  );
}

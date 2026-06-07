/**
 * Controls Component
 * Provides a playback interface for stepping through a sequence of events.
 * Features: Play/Run, First/Last navigation, Previous/Next navigation,
 * Step counter, Reset, and a Seek bar.
 */
export default function Controls({
  run, next, prev, reset,
  onFirst, onLast, onSeek,
  currentStep, stepsLength, loading,
}) {
  /* Derived state for navigation logic and UI state management */
  const hasSteps = stepsLength > 0;
  const isFirst  = !hasSteps || currentStep === 0;
  const isLast   = !hasSteps || currentStep === stepsLength - 1;

  /**
   * Helper function to return dynamic styles for navigation buttons
   * @param {boolean} disabled - Determines the background, cursor, and color
   */
  const btnBase = (disabled) => ({
    border:       "1px solid #334155",
    padding:      "9px 16px",
    borderRadius: "10px",
    fontWeight:   600,
    fontSize:     "13px",
    cursor:       disabled ? "not-allowed" : "pointer",
    transition:   "all 0.2s",
    background:   disabled ? "#1e293b" : "linear-gradient(135deg, #3b82f6, #2563eb)",
    color:        disabled ? "#475569" : "#fff",
  });

  return (
    <div style={{
      display:        "flex",
      flexDirection:  "column",
      alignItems:     "center",
      gap:            "10px",
      padding:        "12px 20px",
      background:     "#0f172a",
      borderRadius:   "14px",
      border:         "1px solid #1e293b",
      width:          "100%",
    }}>

      {/* Row 1: Primary Action and Navigation Buttons */}
      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>

        {/* Run Button: Triggers execution; displays loading state when active */}
        <button onClick={run} disabled={loading} style={{
          background:   loading ? "#166534" : "linear-gradient(135deg, #22c55e, #16a34a)",
          color:        "#fff",
          border:       "none",
          padding:      "9px 24px",
          borderRadius: "10px",
          fontWeight:   700,
          fontSize:     "13px",
          cursor:       loading ? "not-allowed" : "pointer",
          boxShadow:    "0 2px 12px rgba(34,197,94,0.3)",
          minWidth:     "90px",
        }}>
          {loading ? "Running..." : "Run"}
        </button>

        <div style={{ width: "1px", height: "28px", background: "#334155" }} />

        {/* Navigation: Jump to first step */}
        <button onClick={onFirst} disabled={isFirst} style={btnBase(isFirst)} title="First step">⏮</button>

        {/* Navigation: Move to previous step */}
        <button onClick={prev} disabled={isFirst} style={btnBase(isFirst)}>Prev</button>

        {/* Display: Shows current step index out of total steps */}
        <div style={{
          background:   "#1e293b",
          border:       "1px solid #334155",
          borderRadius: "8px",
          padding:      "6px 14px",
          fontSize:     "12px",
          fontWeight:   600,
          color:        hasSteps ? "#94a3b8" : "#475569",
          minWidth:     "80px",
          textAlign:    "center",
          letterSpacing: "0.5px",
        }}>
          {hasSteps ? `${currentStep + 1} / ${stepsLength}` : "— / —"}
        </div>

        {/* Navigation: Move to next step */}
        <button onClick={next} disabled={isLast} style={btnBase(isLast)}>Next</button>

        {/* Navigation: Jump to last step */}
        <button onClick={onLast} disabled={isLast} style={btnBase(isLast)} title="Last step">⏭</button>

        <div style={{ width: "1px", height: "28px", background: "#334155" }} />

        {/* Action: Resets the state or progress */}
        <button onClick={reset} style={{
          background:   "linear-gradient(135deg, #ef4444, #dc2626)",
          color:        "#fff",
          border:       "none",
          padding:      "9px 20px",
          borderRadius: "10px",
          fontWeight:   700,
          fontSize:     "13px",
          cursor:       "pointer",
          boxShadow:    "0 2px 12px rgba(239,68,68,0.25)",
          minWidth:     "80px",
        }}>
          Reset
        </button>

      </div>

      {/* Row 2: Visual Seek Bar and Step Labels */}
      {hasSteps && (
        <div style={{
          display:    "flex",
          alignItems: "center",
          gap:        "10px",
          width:      "100%",
          padding:    "0 4px",
        }}>

          {/* Start step label */}
          <span style={{
            fontSize:   "10px",
            fontWeight: 600,
            color:      "#334155",
            fontFamily: "monospace",
            flexShrink: 0,
          }}>1</span>

          {/* Slider Container with custom track fill implementation */}
          <div style={{ flex: 1, position: "relative" }}>
            {/* Custom track fill to represent progress visually behind the thumb */}
            <div style={{
              position:     "absolute",
              top:          "50%",
              left:         0,
              transform:    "translateY(-50%)",
              height:       "4px",
              width:        `${stepsLength > 1 ? (currentStep / (stepsLength - 1)) * 100 : 100}%`,
              background:   "linear-gradient(90deg, #3b82f6, #60a5fa)",
              borderRadius: "4px",
              pointerEvents: "none",
              transition:   "width 0.1s",
              zIndex:       1,
            }} />

            {/* Native range input for handling user seek interactions */}
            <input
              type="range"
              min={0}
              max={stepsLength - 1}
              value={currentStep}
              onChange={(e) => onSeek(Number(e.target.value))}
              style={{
                width:            "100%",
                height:           "4px",
                appearance:       "none",
                WebkitAppearance: "none",
                background:       "#1e293b",
                borderRadius:     "4px",
                outline:          "none",
                cursor:           "pointer",
                position:         "relative",
                zIndex:           2,
              }}
            />
          </div>

          {/* End step label */}
          <span style={{
            fontSize:   "10px",
            fontWeight: 600,
            color:      "#334155",
            fontFamily: "monospace",
            flexShrink: 0,
          }}>{stepsLength}</span>

        </div>
      )}

      {/* Styles injected for range input thumb and track consistency across browsers */}
      <style>{`
        input[type=range]::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: 16px;
          height: 16px;
          border-radius: 50%;
          background: linear-gradient(135deg, #3b82f6, #2563eb);
          border: 2px solid #0f172a;
          box-shadow: 0 0 8px rgba(59,130,246,0.5);
          cursor: pointer;
          transition: transform 0.15s;
        }
        input[type=range]::-webkit-slider-thumb:hover {
          transform: scale(1.25);
        }
        input[type=range]::-moz-range-thumb {
          width: 16px;
          height: 16px;
          border-radius: 50%;
          background: linear-gradient(135deg, #3b82f6, #2563eb);
          border: 2px solid #0f172a;
          box-shadow: 0 0 8px rgba(59,130,246,0.5);
          cursor: pointer;
        }
        input[type=range]::-webkit-slider-runnable-track {
          background: transparent;
        }
      `}</style>

    </div>
  );
}

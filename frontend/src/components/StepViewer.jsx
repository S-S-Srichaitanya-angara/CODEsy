/**
 * StepViewer Component
 * Tracks and displays the specific line of code being executed
 * at the current point in the debugger's timeline.
 */
export default function StepViewer({ steps, currentStep }) {
  // Check if we have any execution data to display
  const hasSteps = steps.length > 0;

  // Safely extract the data for the active step index
  const step = hasSteps ? steps[currentStep] : null;

  return (
    <div className="h-full flex flex-col">

      {/* HEADER: Progress Tracker
          Displays "Step X / Total" or a placeholder title when idle.
      */}
      <div className="text-sm font-semibold text-gray-300 mb-2" style={{ color: '#ffffff', fontSize: '15px', fontFamily: 'monospace', padding: '8px 0' }}>
        {hasSteps
          ? `Step ${currentStep + 1} / ${steps.length}`
          : ""}
      </div>

      {/* CONTENT BOX: The code line display area */}
      <div className="flex-1 bg-gray-900 rounded-xl p-3 overflow-auto border border-gray-700">

        {/* State 1: Initialization / Idle
            Prompt shown before the user runs the script.
        */}
        {!hasSteps && (
          <div className="text-gray-500 text-sm" style={{ color: '#334155', fontSize: '13px', fontFamily: 'monospace', padding: '8px 0' }}>
            Run your code to see execution steps
          </div>
        )}

        {/* State 2: Boundary Error
            Fallback in case the currentStep index is out of bounds of the steps array.
        */}
        {hasSteps && !step && (
          <div className="text-red-400 text-sm">
            Invalid step
          </div>
        )}

        {/* State 3: Active Line Display
            Renders the actual line of code provided by the backend.
            'whitespace-pre-wrap' preserves the original Python indentation.
        */}
        {hasSteps && step && (
          <pre className="text-green-400 text-sm font-mono whitespace-pre-wrap break-words">
            {step.line || "No line info available"}
          </pre>
        )}

      </div>
    </div>
  );
}

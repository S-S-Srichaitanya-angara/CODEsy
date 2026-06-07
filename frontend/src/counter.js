import { useState } from "react";

// Reusable counter widget.
// Props:
//   initial — starting count value (default 0)
//   step    — how much to add on each increment (default 1)
export default function Counter({ initial = 0, step = 1 }) {

  // count: current displayed value
  // Initialised once from the `initial` prop — prop changes after mount
  // will not reset the counter (use a key prop on the parent if that's needed)
  const [count, setCount] = useState(initial);

  // Use the functional updater form so the increment always builds on the
  // latest state value, even if multiple updates are batched together.
  const increment = () => {
    setCount((prev) => prev + step);
  };

  // Snap back to the original starting value passed in by the parent.
  const reset = () => {
    setCount(initial);
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>

      {/* Primary action: increments by `step` and shows the running total */}
      <button
        onClick={increment}
        className="primary-btn"
      >
        Count: {count}
      </button>

      {/* Secondary action: restores count to `initial` without re-mounting */}
      <button
        onClick={reset}
        className="secondary"
      >
        Reset
      </button>

    </div>
  );
}

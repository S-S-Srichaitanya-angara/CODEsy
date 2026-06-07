/**
 * OutputConsole Component
 * Responsible for rendering the terminal-like output of the code execution.
 * Handles various states: initialization, empty output, errors, and truncated data.
 */
export default function OutputConsole({ step, steps, error }) {
  // Logic to determine execution state
  const hasRun = Array.isArray(steps) && steps.length > 0;

  // We typically want to show the cumulative output from the final available step
  const lastStep = steps?.[steps.length - 1];
  const output = lastStep?.output ?? '';

  // Content validation
  const hasOutput = output.trim().length > 0;

  // Check if the backend limited the output size to prevent UI lag
  const isTruncated = output.includes('[OUTPUT TRUNCATED]') || output.includes('[TRUNCATED]');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>

      {/* Main Scrollable Terminal Container
          The 'minHeight: 0' is a CSS Flexbox fix that allows the container
          to shrink smaller than its content, enabling internal scrolling.
      */}
      <div style={{
        flex: 1,
        minHeight: 0,
        overflowY: 'auto',
        background: 'rgba(0,0,0,0.6)',
        borderRadius: '10px',
        padding: '12px',
        border: '1px solid #334155',
        fontFamily: 'monospace',
        fontSize: '13px',
      }}>

        {/* 1. ERROR STATE: Renders traceback or simple error message in red */}
        {error && (
          <div style={{ color: '#f87171', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
            <div style={{ fontWeight: 'bold', marginBottom: '6px' }}>⬤ Error</div>
            {typeof error === 'string' ? (
              <pre style={{ margin: 0 }}>{error}</pre>
            ) : (
              <div>
                {error.message && <div style={{ marginBottom: '8px' }}>{error.message}</div>}
                {error.traceback && (
                  <div style={{ color: '#fca5a5', fontSize: '12px', opacity: 0.9 }}>
                    {error.traceback.split('\n').map((line, i) => (
                      <div key={i}>{line}</div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 2. INITIAL STATE: Prompt before user hits "Run" */}
        {!error && !hasRun && (
          <div style={{ color: '#475569' }}>Run your code to see output</div>
        )}

        {/* 3. EMPTY STATE: Code ran successfully but didn't call print() */}
        {!error && hasRun && !hasOutput && (
          <div style={{ color: '#475569', fontStyle: 'italic' }}>📭 No output produced</div>
        )}

        {/* 4. SUCCESS STATE: Displays stdout in green */}
        {!error && hasRun && hasOutput && (
          <div style={{ color: '#34d399', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
            {output}

            {/* Warning badge if the output string is too large */}
            {isTruncated && (
              <div style={{
                marginTop: '8px', padding: '8px',
                background: 'rgba(161,98,7,0.2)',
                border: '1px solid rgba(161,98,7,0.4)',
                borderRadius: '6px', color: '#fcd34d', fontSize: '12px'
              }}>
                Output has been truncated for performance
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

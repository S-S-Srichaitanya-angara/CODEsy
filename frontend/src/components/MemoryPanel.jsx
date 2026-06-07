/**
 * MemoryPanel Component
 * Displays the current state of variables (memory) for a specific execution step.
 * It parses type-prefixed strings from the backend and renders them with
 * context-specific styling.
 */
export default function MemoryPanel({ step }) {
  // Extract memory object from the step; default to empty if not present
  const memory = step?.memory ?? {};
  const entries = Object.entries(memory);
  const hasMemory = entries.length > 0;

  /**
   * Identifies the Python data type based on the string prefix
   * provided by the execution engine (e.g., "<int> 5")
   */
  const getType = (value) => {
    if (typeof value !== 'string') return 'unknown';
    if (value.startsWith('<int>') || value.startsWith('<float>')) return 'number';
    if (value.startsWith('<str>'))     return 'string';
    if (value.startsWith('<bool>'))    return 'bool';
    if (value.startsWith('<list>'))    return 'list';
    if (value.startsWith('<dict>'))    return 'dict';
    if (value.startsWith('<NoneType>')) return 'null';
    return 'unknown';
  };

  /**
   * Visual configuration for different data types.
   * Maps types to specific color palettes and human-readable labels.
   */
  const typeStyles = {
    number:  { color: '#f59e0b', bg: 'rgba(245,158,11,0.08)',   border: 'rgba(245,158,11,0.2)',   label: 'int/float' },
    string:  { color: '#34d399', bg: 'rgba(52,211,153,0.08)',   border: 'rgba(52,211,153,0.2)',   label: 'str' },
    bool:    { color: '#a78bfa', bg: 'rgba(167,139,250,0.08)',  border: 'rgba(167,139,250,0.2)',  label: 'bool' },
    list:    { color: '#38bdf8', bg: 'rgba(56,189,248,0.08)',   border: 'rgba(56,189,248,0.2)',   label: 'list' },
    dict:    { color: '#fb923c', bg: 'rgba(251,146,60,0.08)',   border: 'rgba(251,146,60,0.2)',   label: 'dict' },
    null:    { color: '#64748b', bg: 'rgba(100,116,139,0.08)',  border: 'rgba(100,116,139,0.2)',  label: 'None' },
    unknown: { color: '#94a3b8', bg: 'rgba(148,163,184,0.08)', border: 'rgba(148,163,184,0.2)',  label: '?' },
  };

  /**
   * Removes the metadata prefix (e.g., "<int> ") to display
   * the raw variable value in the UI.
   */
  const stripPrefix = (value) => String(value).replace(/^<[^>]+>\s*/, '');

  /**
   * Helper component to render the formatted value.
   */
  const renderValue = (value, type) => (
    <div style={{
      fontFamily: 'monospace', fontSize: '15px', fontWeight: 700,
      color: typeStyles[type].color, marginTop: '2px',
    }}>
      {stripPrefix(value)}
    </div>
  );

  return (
    <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>

      {/* State 1: No execution data yet */}
      {!step && (
        <div style={{ color: '#334155', fontSize: '13px', fontFamily: 'monospace', padding: '8px 0' }}>
          Run code to inspect memory
        </div>
      )}

      {/* State 2: Active step but no local/global variables defined */}
      {step && !hasMemory && (
        <div style={{ color: '#334155', fontSize: '13px', fontFamily: 'monospace', padding: '8px 0' }}>
          No variables at this step
        </div>
      )}

      {/* State 3: Render list of variables as stylized cards */}
      {hasMemory && entries.map(([key, value]) => {
        const type = getType(value);
        const style = typeStyles[type];

        return (
          <div key={key} style={{
            background: style.bg,
            border: `1px solid ${style.border}`,
            borderRadius: '10px',
            padding: '10px 12px',
            transition: 'all 0.2s',
          }}>
            {/* Variable Header: Name and Type Badge */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontFamily: 'monospace', fontSize: '13px', fontWeight: 600, color: '#f1f5f9' }}>
                {key}
              </div>
              <div style={{
                fontSize: '10px', fontWeight: 700, letterSpacing: '0.5px',
                color: style.color, background: style.border,
                padding: '2px 7px', borderRadius: '20px',
                border: `1px solid ${style.border}`,
              }}>
                {style.label}
              </div>
            </div>

            {/* Variable Value Body */}
            {renderValue(value, type)}
          </div>
        );
      })}
    </div>
  );
}

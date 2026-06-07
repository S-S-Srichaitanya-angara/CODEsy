import { useRef, useEffect } from "react";
import Editor from "@monaco-editor/react";

/**
 * A Monaco-based Python code editor with optional read-only mode
 * and real-time line highlighting for step-by-step code execution.
 *
 * @param {string}   code         - The current code content
 * @param {Function} setCode      - Callback to update code on change
 * @param {number}   currentLine  - Line number to highlight (e.g. during execution)
 * @param {boolean}  readOnly     - Disables editing when true
 */
export default function CodeEditor({ code, setCode, currentLine, readOnly }) {
  const editorRef = useRef(null);        // Holds the Monaco editor instance after mount
  const decorationsRef = useRef([]);     // Tracks active line highlight decorations for cleanup

  // Runs once when the editor mounts — stores the instance and sets indentation options
  const handleMount = (editor) => {
    editorRef.current = editor;

    // Force correct tokenization on mount
    editor.getModel()?.updateOptions({ tabSize: 4, insertSpaces: true });
  };

  // Re-runs whenever currentLine changes — updates the highlighted line decoration
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;

    // If no line is active (e.g. execution stopped), clear all decorations
    if (!currentLine) {
      decorationsRef.current = editor.deltaDecorations(
        decorationsRef.current, []
      );
      return;
    }

    // Replace previous decoration with a new one on the current execution line
    decorationsRef.current = editor.deltaDecorations(
      decorationsRef.current,
      [{
        range: {
          startLineNumber: currentLine,
          startColumn: 1,
          endLineNumber: currentLine,
          endColumn: 1,
        },
        options: {
          isWholeLine: true,
          className: "current-line-highlight",       // CSS class for line background
          glyphMarginClassName: "current-line-glyph", // CSS class for gutter indicator
        },
      }]
    );

    // Scroll the highlighted line into view, centered in the editor
    editor.revealLineInCenter(currentLine);
  }, [currentLine]);

  return (
    <div className="h-full w-full rounded-xl overflow-hidden border border-gray-700">
      <Editor
        height="100%"
        theme="vs-dark"
        language="python"
        value={code}
        onMount={handleMount}
        onChange={(value) => {
          // Guard against undefined values Monaco may emit during initialization
          if (typeof value === "string") setCode(value);
        }}
        loading="Loading editor..."
        options={{
          fontSize: 14,
          minimap: { enabled: false },       // Hide the minimap for a cleaner UI
          wordWrap: "on",
          automaticLayout: true,             // Recalculates layout on container resize
          scrollBeyondLastLine: false,
          padding: { top: 10 },
          lineNumbers: "on",
          renderLineHighlight: "none",       // Disable default highlight — we use custom decorations
          cursorSmoothCaretAnimation: true,
          smoothScrolling: true,
          glyphMargin: true,                 // Required to show gutter icons/decorations
          readOnly: readOnly,
          // These two fix the spacebar/whitespace issue
          useTabStops: true,
          tabSize: 4,
        }}
      />
    </div>
  );
}

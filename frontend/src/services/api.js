// Base URL for the remote code execution API server.
// Set VITE_API_URL in a .env file (local/Codespaces) or in your host's
// environment variables (e.g. Vercel Project Settings -> Environment Variables)
// to point at your deployed backend, e.g. https://codesy-backend.onrender.com
const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/+$/, "");

/**
 * Sends code to the remote execution API and returns the result.
 * Automatically aborts the request if it takes longer than 10 seconds.
 *
 * @param {string} code - The code string to be executed on the server
 * @returns {Promise<{ steps: Array, output: string|null, error: string|null }>}
 */
export const executeCode = async (code) => {
  // Set up an abort controller to enforce a 10-second request timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  try {
    // POST the code to the /execute endpoint
    const res = await fetch(`${API_URL}/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
      signal: controller.signal, // Attach the abort signal for timeout support
    });

    // If the server responds with a non-2xx status, extract and return the error
    if (!res.ok) {
      const data = await res.json().catch(() => ({})); // Safely parse error body
      return {
        steps: [],
        output: null,
        error: data.error || `Server error: ${res.status}`,
      };
    }

    // Parse the successful response, falling back to an empty object if parsing fails
    const data = await res.json().catch(() => ({}));

    // Normalize and return the execution result
    return {
      steps: Array.isArray(data.steps) ? data.steps : [],          // Execution steps, if provided
      output: typeof data.output === 'string' ? data.output : null, // Final output string
      error: data.error || null,                                     // Any execution-level error
    };

  } catch (err) {
    // Handle network failures and timeout (AbortError) gracefully
    console.error("API Error:", err);
    return {
      steps: [],
      output: null,
      error: err.name === "AbortError" ? "Request timed out" : err.message,
    };
  } finally {
    // Always clear the timeout to prevent memory leaks, regardless of outcome
    clearTimeout(timeoutId);
  }
};

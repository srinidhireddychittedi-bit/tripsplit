"use client";

/**
 * Shown only if the root layout itself fails, so it brings its own <html> and
 * plain styles: the app's stylesheet may be what broke.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          fontFamily: "system-ui, sans-serif",
          background: "#FBF8F1",
          color: "#1C1A17",
          textAlign: "center",
        }}
      >
        <main style={{ padding: 24 }}>
          <h1 style={{ fontWeight: 600 }}>TripSplit could not load</h1>
          <p>Your data is safe. Please try again in a moment.</p>
          <button
            type="button"
            onClick={reset}
            style={{
              padding: "10px 18px",
              borderRadius: 999,
              border: 0,
              background: "#1C1A17",
              color: "#fff",
            }}
          >
            Try again
          </button>
          {error.digest && (
            <p style={{ fontSize: 12, opacity: 0.7 }}>
              Reference: {error.digest}
            </p>
          )}
        </main>
      </body>
    </html>
  );
}

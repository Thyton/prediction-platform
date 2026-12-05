"use client";

// Route-level error boundary: a render failure shows an honest message with a
// retry, instead of Vercel's default error page.
export default function Error({ error, reset }) {
  return (
    <section style={{ maxWidth: 640, margin: "0 auto", textAlign: "center", padding: "60px 20px" }}>
      <p className="eyebrow">SOMETHING BROKE</p>
      <h1 style={{ fontSize: "2rem" }}>That view failed to load.</h1>
      <p className="lede">
        The data behind it is regenerated every half hour, so a retry usually clears it.
      </p>
      <p style={{ marginTop: 20 }}>
        <button className="btn" onClick={reset}>Try again</button>
      </p>
    </section>
  );
}

import Link from "next/link";

export default function NotFound() {
  return (
    <section style={{ maxWidth: 560, margin: "0 auto", textAlign: "center", padding: "64px 20px" }}>
      <h1 style={{ fontSize: 28, margin: "0 0 8px" }}>This page isn&apos;t here</h1>
      <p style={{ color: "var(--muted)", margin: 0 }}>The link may be old, or the game is over. Every finished game is on the record.</p>
      <p style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap", marginTop: 22 }}>
        <Link className="btn" href="/">See today&apos;s tips</Link>
        <Link className="btn btn-ghost" href="/record">The record</Link>
      </p>
    </section>
  );
}

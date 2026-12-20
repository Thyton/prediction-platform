import Link from "next/link";

export default function NotFound() {
  return (
    <section style={{ maxWidth: 560, margin: "0 auto", textAlign: "center", padding: "64px 20px" }}>
      <h1 style={{ fontSize: 28, margin: "0 0 8px" }}>This forecast has closed</h1>
      <p style={{ color: "var(--muted)", margin: 0 }}>It may have resolved, or the link is old. Its result is on the record.</p>
      <p style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap", marginTop: 22 }}>
        <Link className="btn" href="/">See what&apos;s open</Link>
        <Link className="btn btn-ghost" href="/record">The record</Link>
      </p>
    </section>
  );
}

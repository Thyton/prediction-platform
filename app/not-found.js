import Link from "next/link";

// A 404 that keeps the brand voice and gives the visitor somewhere to go.
export default function NotFound() {
  return (
    <section style={{ maxWidth: 640, margin: "0 auto", textAlign: "center", padding: "60px 20px" }}>
      <p className="eyebrow">404</p>
      <h1 style={{ fontSize: "2rem" }}>That page has gone cold.</h1>
      <p className="lede">
        The pick, team or page you asked for isn&apos;t here — it may have settled, or the link is old.
      </p>
      <p style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap", marginTop: 20 }}>
        <Link className="btn" href="/">Today&apos;s board →</Link>
        <Link className="btn btn-ghost" href="/record">The record</Link>
      </p>
    </section>
  );
}

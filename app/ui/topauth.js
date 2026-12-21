"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

// Header buttons: Log in / Sign up for guests, the member's AI calls once signed in.
export default function TopAuth() {
  const [me, setMe] = useState(null);
  useEffect(() => {
    let live = true;
    fetch("/api/me", { cache: "no-store" }).then((r) => r.json()).then((d) => live && setMe(d)).catch(() => {});
    return () => { live = false; };
  }, []);
  if (me?.signedIn) {
    return (
      <>
        {!me.pro && <Link className="top-link hide-sm" href="/pricing">Get Pro</Link>}
        <Link className="btn btn-sm" href="/dashboard">{me.pro ? "My AI calls" : "My account"}</Link>
      </>
    );
  }
  return (
    <>
      <Link className="top-link hide-sm" href="/pricing">Pro</Link>
      <Link className="btn btn-ghost btn-sm hide-sm" href="/login">Log in</Link>
      <Link className="btn btn-sm" href="/start">Sign up</Link>
    </>
  );
}

"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

// Header: Log in / Sign up for guests. Signed in: the member's AI calls and an
// account menu (profile, plan, billing, invite, log out), like any app.
export default function TopAuth() {
  const [me, setMe] = useState(null);
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    let live = true;
    fetch("/api/me", { cache: "no-store" }).then((r) => r.json()).then((d) => live && setMe(d)).catch(() => {});
    return () => { live = false; };
  }, []);
  useEffect(() => {
    if (!open) return;
    const off = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", off);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", off); document.removeEventListener("keydown", esc); };
  }, [open]);

  if (me?.signedIn) {
    const logout = async () => {
      await fetch("/api/auth/logout", { method: "POST" });
      window.location.href = "/";
    };
    return (
      <>
        {!me.pro && <Link className="btn btn-sm hide-sm" href="/pricing">Get Pro</Link>}
        <Link className="top-link hide-sm" href="/dashboard">My AI calls</Link>
        <div className="acct" ref={box}>
          <button type="button" className="acct-btn" aria-haspopup="menu" aria-expanded={open} aria-label="Your account" onClick={() => setOpen(!open)}>
            <span className="acct-av">{(me.email || "?")[0].toUpperCase()}</span>
            {me.pro && <span className="acct-pro">Pro</span>}
          </button>
          {open && (
            <div className="acct-menu" role="menu">
              <div className="acct-who">
                <b>{me.email}</b>
                <span className={"acct-plan" + (me.pro ? " pro" : "")}>{me.plan}</span>
              </div>
              <Link role="menuitem" href="/dashboard" onClick={() => setOpen(false)}>My AI calls</Link>
              <Link role="menuitem" href="/account" onClick={() => setOpen(false)}>Account and subscription</Link>
              <Link role="menuitem" href="/account#invite" onClick={() => setOpen(false)}>Invite friends, get Pro free</Link>
              {!me.pro && <Link role="menuitem" className="acct-up" href="/pricing" onClick={() => setOpen(false)}>Upgrade to Pro</Link>}
              <button type="button" role="menuitem" className="acct-out" onClick={logout}>Log out</button>
            </div>
          )}
        </div>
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

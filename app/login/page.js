"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { safeNext } from "../../lib/labels";

export default function Login() {
  const [mode, setMode] = useState("in"); // in | up | forgot
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [digest, setDigest] = useState(false); // unticked: opt-in only
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [carry, setCarry] = useState({ next: "", track: "" });
  const router = useRouter();

  // ?up=1 opens on "create account"; ?track=<pick>&next=<path> carries a
  // signed-out "+ Track" tap through signup and back to the same pick.
  // Read from window, not useSearchParams, so the page stays static.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("up") === "1") setMode("up");
    setCarry({ next: safeNext(q.get("next")), track: (q.get("track") || "").slice(0, 80) });
  }, []);

  function go(next) {
    setMode(next);
    setErr("");
    setNote("");
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setNote("");
    const url =
      mode === "forgot" ? "/api/auth/forgot" : mode === "up" ? "/api/auth/signup" : "/api/auth/login";
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(mode === "forgot" ? { email } : mode === "up" ? { email, password, digest } : { email, password }),
    });
    const d = await r.json().catch(() => ({}));
    setBusy(false);

    if (mode === "forgot") {
      if (!r.ok) return setErr(d.error || "Something went wrong.");
      return setNote(
        d.link
          ? "Reset link ready — open it below."
          : "If that address has an account, a reset link is on its way."
      );
    }
    if (!r.ok) {
      setErr(d.error || "Something went wrong.");
      // a wrong password or unknown address is a chance to guide, not block
      if (d.code === "missing") setNote("No account yet — create one below.");
      if (d.code === "badpw") setNote("Password wrong. Reset it if you have forgotten it.");
      if (d.code === "exists") setNote("Sign in instead, or reset the password.");
      return;
    }
    const desk = carry.track === "desk";
    if (desk) {
      // copy the desk: additive, never untracks anything
      await fetch("/api/follow/desk", { method: "POST" }).catch(() => null);
    } else if (carry.track) {
      // set, never toggle: an existing member who already tracks it stays tracked
      await fetch("/api/follow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gameId: carry.track, on: true }),
      }).catch(() => null);
    }
    router.push(carry.next || (carry.track && !desk ? `/p/${encodeURIComponent(carry.track)}` : "/dashboard"));
    router.refresh();
  }

  const title = mode === "up" ? "Create your account" : mode === "forgot" ? "Reset password" : "Sign in";

  return (
    <section className="hero narrow">
      <h1 style={{ fontSize: "2rem" }}>{title}</h1>
      <p className="lede">
        {carry.track && mode !== "forgot"
          ? mode === "up"
            ? carry.track === "desk"
              ? "One step: create a free account and every open pick is tracked at 1u straight away."
              : "One step: create a free account and that pick is tracked in your record straight away."
            : carry.track === "desk"
              ? "Sign in and every open pick is tracked at 1u straight away."
              : "Sign in and that pick is tracked in your record straight away."
          : mode === "up"
          ? "Free, no card: an AI pick every day, TipLab AI's chance and tip on every game, and the free game."
          : mode === "forgot"
            ? "Enter your address and we'll send a reset link."
            : "Welcome back."}
      </p>

      <form className="grid2" onSubmit={submit}>
        <input
          type="email" required placeholder="Email" value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        {mode !== "forgot" && (
          <input
            type="password" required minLength={8}
            placeholder={mode === "up" ? "Password (8+ chars)" : "Password"}
            value={password} onChange={(e) => setPassword(e.target.value)}
          />
        )}
        {mode === "up" && (
          <label className="muted-note optin">
            <input type="checkbox" checked={digest} onChange={(e) => setDigest(e.target.checked)} />
            Email me the daily free pick
          </label>
        )}
        {err && <p className="err">{err}</p>}
        {note && <p className="muted-note">{note}</p>}
        <button type="submit" disabled={busy}>
          {busy ? "Working…" : mode === "up" ? "Create account" : mode === "forgot" ? "Send reset link" : "Sign in"}
        </button>
      </form>

      <p className="muted-note" style={{ marginTop: 14 }}>
        {mode === "in" && (
          <>
            New here?{" "}
            <a href="#" onClick={(e) => { e.preventDefault(); go("up"); }}>Create an account</a>
            {" · "}
            <a href="#" onClick={(e) => { e.preventDefault(); go("forgot"); }}>Forgot password</a>
          </>
        )}
        {mode !== "in" && (
          <a href="#" onClick={(e) => { e.preventDefault(); go("in"); }}>{mode === "up" ? "Already have an account? Sign in" : "Back to sign in"}</a>
        )}
      </p>
    </section>
  );
}

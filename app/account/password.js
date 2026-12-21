"use client";
import { useState } from "react";

// Sends the same reset link as "Forgot password", to the signed-in email.
export default function ChangePassword({ email }) {
  const [state, setState] = useState("");
  return (
    <button
      type="button"
      className="ac-link"
      disabled={state === "busy" || state === "sent"}
      onClick={async () => {
        setState("busy");
        const r = await fetch("/api/auth/forgot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) }).catch(() => null);
        setState(r && r.ok ? "sent" : "err");
      }}
    >
      {state === "sent" ? `Link sent to ${email}` : state === "err" ? "Couldn't send it. Try again" : state === "busy" ? "Sending…" : "Change password"}
    </button>
  );
}

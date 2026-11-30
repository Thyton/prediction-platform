"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

// One tap: every open pick on the desk goes into the member's record at 1u.
// Signed out, the tap rides through signup (?track=desk) and lands back here.
export default function CopyDesk({ count, done, next = "/" }) {
  const [state, setState] = useState(done ? "done" : "idle");
  const router = useRouter();
  if (!count) return null;

  async function go(e) {
    e.preventDefault();
    if (state !== "idle") return;
    setState("busy");
    const r = await fetch("/api/follow/desk", { method: "POST" }).catch(() => null);
    if (r && r.ok) {
      setState("done");
      router.refresh();
    } else if (r && r.status === 401) {
      router.push(`/login?up=1&track=desk&next=${encodeURIComponent(next)}`);
    } else {
      setState("idle");
    }
  }

  return (
    <button className={"follow copydesk" + (state === "done" ? " on" : "")} onClick={go} disabled={state === "busy"}
      title="Track every open pick at a flat 1u stake">
      {state === "done" ? "✓ Desk copied" : state === "busy" ? "Copying…" : `Copy the desk · track all ${count} at 1u`}
    </button>
  );
}

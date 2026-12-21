import { cookies } from "next/headers";
import { read } from "./store";

// Owner and team accounts get Pro without paying. The addresses live in the
// PRO_EMAILS setting on Vercel (comma separated), never in this public repo.
const OWNERS = new Set(
  (process.env.PRO_EMAILS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)
);

export async function currentUser() {
  const jar = await cookies();
  const token = jar.get("sid")?.value;
  if (!token) return null;
  const db = await read();
  const user = db.users.find((u) => (u.sessions || []).includes(token)) || null;
  if (user && OWNERS.has(String(user.email || "").toLowerCase())) {
    user.pro = true;
    user.owner = true;
  } else if (user && !user.pro && user.proUntil && new Date(user.proUntil).getTime() > Date.now()) {
    user.pro = true;
    user.proFree = true;
  }
  return user;
}

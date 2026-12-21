// The member's plan in words, for the header menu and the account page. Server-only.
export function planInfo(user) {
  if (!user) return null;
  if (user.owner) return { key: "owner", name: "Owner · Pro", pro: true, paid: false };
  if (user.proFree) {
    const until = new Date(user.proUntil).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    return { key: "free-time", name: `Pro free until ${until}`, pro: true, paid: false, until };
  }
  if (user.pro) return { key: "pro", name: user.plan === "year" ? "Pro yearly" : user.plan === "month" ? "Pro monthly" : "Pro", pro: true, paid: true, interval: user.plan || null };
  return { key: "free", name: "Free", pro: false, paid: false };
}

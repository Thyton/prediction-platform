import { redirect } from "next/navigation";
import { SPORT_LABEL } from "../../../lib/labels";

// Old per-sport desk: every sport now lives on the games board.
export const dynamic = "force-dynamic";

export default async function SportPage({ params }) {
  const { sport } = await params;
  const label = SPORT_LABEL[sport];
  redirect(label ? `/games?l=${encodeURIComponent(label)}` : "/games");
}

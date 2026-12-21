import { redirect } from "next/navigation";
import { currentUser } from "../../lib/session";

// "Sign up" lands on the create-account form; members go to their AI calls.
export const dynamic = "force-dynamic";

export default async function Start() {
  const user = await currentUser();
  redirect(user ? "/dashboard" : "/login?up=1&next=/dashboard");
}

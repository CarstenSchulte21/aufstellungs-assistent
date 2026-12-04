import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import AppShell from "@/components/AppShell";
import { navFrom } from "@/components/nav";
import FaqContent from "./FaqContent";

export const dynamic = "force-dynamic";

export default async function FaqPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <AppShell
      nav={navFrom(session)}
      title="FAQ & Funktionsübersicht"
      userEmail={user?.email ?? ""}
    >
      <FaqContent />
    </AppShell>
  );
}

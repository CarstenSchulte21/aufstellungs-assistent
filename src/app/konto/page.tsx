import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import AppShell from "@/components/AppShell";
import { navFrom } from "@/components/nav";
import PasswortForm from "./PasswortForm";

export const dynamic = "force-dynamic";

export default async function KontoPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <AppShell
      nav={navFrom(session)}
      title="Mein Konto"
      subtitle={`Angemeldet als ${user?.email}. Hier kannst du dein Passwort setzen oder ändern — das wirkt sofort, ohne E-Mail.`}
      userEmail={user?.email ?? ""}
      width="sm"
    >
      <PasswortForm />
    </AppShell>
  );
}

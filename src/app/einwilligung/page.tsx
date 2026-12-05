import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ConsentForm from "./ConsentForm";
import AuthFrame from "@/components/AuthFrame";

export const dynamic = "force-dynamic";

export default async function EinwilligungPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profil } = await supabase
    .from("benutzer")
    .select("spieler_id")
    .eq("id", user.id)
    .maybeSingle();

  // Ohne verknüpften Spieler gibt es keine Bot-Kommunikation -> keine Einwilligung nötig.
  if (!profil?.spieler_id) redirect("/");

  const { data: spieler } = await supabase
    .from("spieler")
    .select("name, dsgvo_einwilligung_am")
    .eq("id", profil.spieler_id)
    .maybeSingle();

  if (spieler?.dsgvo_einwilligung_am) redirect("/");

  return (
    <AuthFrame title={`Willkommen${spieler?.name ? `, ${spieler.name}` : ""}!`} wide>
      <p className="text-ink-2">
        Bevor es losgeht, brauchen wir einmal deine Einwilligung nach der DSGVO.
      </p>

      <dl className="mt-5 space-y-4">
        <div>
          <dt className="font-semibold">Zweck</dt>
          <dd className="text-ink-2">
            Der Aufstellungs-Assistent fragt deine Verfügbarkeit für Spieltage
            ab (per Telegram oder in dieser Webapp) und hilft den
            Mannschaftsführern bei der Planung.
          </dd>
        </div>
        <div>
          <dt className="font-semibold">Daten</dt>
          <dd className="text-ink-2">
            Name, Kontaktdaten, deine Zu-/Absagen und Abwesenheiten. Sichtbar
            für den Verein sind deine Status in der Matrix; Freitext-Kommentare
            sehen nur du, dein Mannschaftsführer und der Admin.
          </dd>
        </div>
        <div>
          <dt className="font-semibold">Widerruf</dt>
          <dd className="text-ink-2">
            Du kannst deine Einwilligung jederzeit gegenüber deinem
            Mannschaftsführer widerrufen. Ohne Einwilligung bekommst du keine
            Bot-Nachrichten; die Webapp kannst du im Lesemodus weiter nutzen.
          </dd>
        </div>
      </dl>

      <ConsentForm />
    </AuthFrame>
  );
}

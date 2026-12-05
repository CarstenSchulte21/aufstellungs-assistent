import Icon from "@/components/Icon";
import AppShell from "@/components/AppShell";
import { navFrom } from "@/components/nav";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAdmin } from "@/lib/supabase/admin";
import { getSession } from "@/lib/auth";
import { ladeAdoption } from "@/lib/statistik";

export const dynamic = "force-dynamic";

// Sprechende Namen für die normalisierten Pfade
const SEITEN_LABEL: Record<string, string> = {
  "/": "Übersicht (Startseite)",
  "/spieltage": "Alle Spieltage",
  "/meine-spieltage": "Spieltagsplanung",
  "/spieltag/[id]": "Spieltag-Detail",
  "/kader": "Kader",
  "/regeln": "Regeln",
  "/einsaetze": "Einsätze",
  "/koppeln": "Telegram-Kopplung",
  "/neuigkeiten": "Neuigkeiten",
  "/faq": "FAQ",
  "/info": "Info & Hilfe",
  "/konto": "Konto / Passwort",
  "/mannschaft": "Meine Mannschaft",
  "/admin": "Verwaltung",
  "/admin/spielplan": "Verwaltung · Spielplan",
  "/admin/stammdaten": "Verwaltung · Stammdaten",
  "/admin/fuehrung": "Verwaltung · Führung",
  "/admin/admins": "Verwaltung · Administratoren",
  "/admin/statistik": "Verwaltung · Statistik",
};

function label(pfad: string): string {
  return SEITEN_LABEL[pfad] ?? pfad;
}

function fmtDatum(iso: string | null): string {
  if (!iso) return "nie";
  return new Date(iso).toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export default async function StatistikPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!session.isAdmin) redirect("/");

  const adoption = await ladeAdoption(getAdmin());

  // Seitenaufrufe der letzten 30 Tage (aggregiert, anonym)
  const supabase = createClient();
  const seit = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
  const { data: agg } = await supabase.rpc("seiten_aufrufe_agg", { seit });
  const rows = (agg ?? []) as { pfad: string; rolle: string; anzahl: number }[];

  let gesamt = 0;
  const proPfad = new Map<string, number>();
  const proRolle = new Map<string, number>();
  for (const r of rows) {
    const n = Number(r.anzahl) || 0;
    gesamt += n;
    proPfad.set(r.pfad, (proPfad.get(r.pfad) ?? 0) + n);
    proRolle.set(r.rolle ?? "—", (proRolle.get(r.rolle ?? "—") ?? 0) + n);
  }
  const topPfade = Array.from(proPfad.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15);
  const maxPfad = topPfade[0]?.[1] ?? 1;
  const rollen = Array.from(proRolle.entries()).sort((a, b) => b[1] - a[1]);

  return (
    <AppShell nav={navFrom(session)} title="Statistik" back="/admin" width="md">
      <div className="space-y-10">
        {/* adoption */}
        <section>
          <h2 className="h-section mb-3">Adoption &amp; Erreichbarkeit</h2>
          <dl className="sheet rows overflow-hidden">
            <Kennzahl label="Spieler gesamt" wert={adoption.spielerGesamt} />
            <Kennzahl label="mit Konto" wert={adoption.mitKonto} />
            <Kennzahl label="ohne Konto" wert={adoption.ohneKonto} ton="warn" />
            <Kennzahl label="mit Telegram" wert={adoption.mitTelegram} />
            <Kennzahl label="mit E-Mail" wert={adoption.mitEmail} />
            <Kennzahl
              label="ohne Kanal"
              wert={adoption.ohneKanal}
              ton={adoption.ohneKanal > 0 ? "warn" : "ok"}
            />
          </dl>
        </section>

        {/* activity */}
        <section>
          <h2 className="h-section">Nutzungs-Aktivität</h2>
          <p className="meta mb-3">
            Zuletzt aktiv (echte Seitennutzung; ersatzweise letzte Anmeldung),
            bezogen auf verknüpfte Konten ({adoption.mitKonto}).
          </p>
          <dl className="sheet rows overflow-hidden">
            <Kennzahl label="aktiv (30 Tage)" wert={adoption.aktiv30} ton="ok" />
            <Kennzahl
              label="länger als 30 Tage"
              wert={adoption.laenger30}
              ton={adoption.laenger30 > 0 ? "warn" : "ok"}
            />
            <Kennzahl
              label="nie aktiv"
              wert={adoption.nieAktiv}
              ton={adoption.nieAktiv > 0 ? "warn" : "ok"}
            />
          </dl>

          {adoption.stille.length > 0 && (
            <>
              <h3 className="h-sub mb-2 mt-6">Stille Nutzer (nie oder lange nicht aktiv)</h3>
              <ul className="sheet rows overflow-hidden">
                {adoption.stille.map((s) => (
                  <li key={s.name} className="flex items-center justify-between gap-3 px-4 py-2">
                    <span className="font-medium">{s.name}</span>
                    <span className="cond text-sm text-ink-2">{fmtDatum(s.letzteAktivitaet)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        {/* page views */}
        <section>
          <h2 className="h-section">Seitenaufrufe (letzte 30 Tage)</h2>
          <p className="meta mb-3">
            Anonym erfasst — nur Seite und Rolle, kein Personenbezug. Gesamt:{" "}
            <strong className="text-ink">{gesamt}</strong>
            {rollen.length > 0 && (
              <>
                {" · "}
                {rollen.map(([r, n], i) => (
                  <span key={r}>
                    {i > 0 ? ", " : ""}
                    {r}: {n}
                  </span>
                ))}
              </>
            )}
          </p>

          {topPfade.length === 0 ? (
            <p className="sheet sheet-pad text-ink-2">
              Noch keine Aufrufe erfasst. Die Zählung beginnt mit dem nächsten
              Deployment.
            </p>
          ) : (
            <ul className="sheet rows overflow-hidden">
              {topPfade.map(([pfad, n]) => (
                <li key={pfad} className="grid grid-cols-[minmax(0,11rem)_1fr_3rem] items-center gap-3 px-4 py-2 text-sm">
                  <span className="truncate font-medium">{label(pfad)}</span>
                  <span className="h-2.5 overflow-hidden rounded-sm bg-sunken">
                    <span
                      className="block h-full rounded-sm bg-club"
                      style={{ width: `${Math.round((n / maxPfad) * 100)}%` }}
                    />
                  </span>
                  <span className="text-right font-bold">{n}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AppShell>
  );
}

// One figure as a row: what is counted, how many, and whether it needs a look.
function Kennzahl({
  label,
  wert,
  ton = "neutral",
}: {
  label: string;
  wert: number;
  ton?: "neutral" | "ok" | "warn";
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-2.5">
      <dt className="mr-auto">{label}</dt>
      {ton === "warn" && wert > 0 && <Icon name="alert" size={18} className="text-warm" />}
      <dd
        className={`cond min-w-8 text-right text-xl font-extrabold ${
          ton === "warn" && wert > 0 ? "text-warm" : ton === "ok" ? "text-ja" : ""
        }`}
      >
        {wert}
      </dd>
    </div>
  );
}

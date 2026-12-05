import { getAdmin } from "@/lib/supabase/admin";
import {
  pruefeAntwortToken,
  baueAntwortToken,
  type Antwort,
} from "@/lib/antwortToken";
import { upsertVerfuegbarkeit } from "@/lib/telegram/abfrage";
import { heuteBerlin } from "@/lib/cron";
import AuthFrame from "@/components/AuthFrame";
import Icon, { type IconName } from "@/components/Icon";
import { StatusMark } from "@/components/Status";

export const dynamic = "force-dynamic";

const LABEL: Record<Antwort, string> = {
  zugesagt: "Ich bin dabei",
  abgesagt: "Ich kann nicht",
  unsicher: "Unsicher",
};
const KNOPF: Record<Antwort, { cls: string; icon: IconName }> = {
  zugesagt: { cls: "btn btn-ja", icon: "check" },
  abgesagt: { cls: "btn btn-nein", icon: "x" },
  unsicher: { cls: "btn btn-secondary", icon: "wave" },
};

function fmt(iso: string) {
  return new Date(iso + "T00:00:00").toLocaleDateString("de-DE", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
  });
}

function Rahmen({ children }: { children: React.ReactNode }) {
  return <AuthFrame title="Deine Antwort">{children}</AuthFrame>;
}

export default async function AntwortPage({
  searchParams,
}: {
  searchParams: { t?: string };
}) {
  const daten = pruefeAntwortToken(searchParams.t ?? "");
  if (!daten) {
    return (
      <Rahmen>
        <p className="text-ink-2">
          Dieser Link ist ungültig oder nicht mehr gültig. Bitte antworte direkt
          in der App unter „Spieltagsplanung“.
        </p>
        <a href="/meine-spieltage" className="btn btn-primary mt-5 w-full">
          Zur Spieltagsplanung
        </a>
      </Rahmen>
    );
  }

  const admin = getAdmin();
  const { data: spiel } = await admin
    .from("spiele")
    .select(
      "id, datum, uhrzeit, heim, gegner, status, mannschaften:mannschaft_id(name)"
    )
    .eq("id", daten.spielId)
    .maybeSingle();
  const { data: spieler } = await admin
    .from("spieler")
    .select("name")
    .eq("id", daten.spielerId)
    .maybeSingle();

  if (!spiel) {
    return (
      <Rahmen>
        <p className="text-ink-2">Dieser Spieltag existiert nicht mehr.</p>
      </Rahmen>
    );
  }

  const s = spiel as any;
  const beschreibung = `${fmt(s.datum)}${
    s.uhrzeit ? ` · ${String(s.uhrzeit).slice(0, 5)}` : ""
  } · ${s.heim ? "Heim" : "Auswärts"} gegen ${s.gegner}`;

  if (s.status === "abgesetzt") {
    return (
      <Rahmen>
        <p className="text-ink-2">
          Dieses Spiel wurde abgesetzt — {beschreibung}. Du musst nichts weiter
          tun.
        </p>
      </Rahmen>
    );
  }

  if (s.datum < heuteBerlin()) {
    return (
      <Rahmen>
        <p className="text-ink-2">
          Dieser Spieltag ({beschreibung}) liegt bereits in der Vergangenheit —
          eine Antwort ist nicht mehr nötig.
        </p>
      </Rahmen>
    );
  }

  await upsertVerfuegbarkeit(
    admin,
    daten.spielId,
    daten.spielerId,
    daten.antwort,
    "email"
  );

  const andere = (["zugesagt", "abgesagt", "unsicher"] as Antwort[]).filter(
    (a) => a !== daten.antwort
  );

  return (
    <Rahmen>
      <div className="flex items-start gap-3">
        <StatusMark status={daten.antwort} size={44} />
        <div>
          <p className="text-lg font-bold leading-snug">
            Danke{spieler?.name ? `, ${(spieler as any).name.split(" ")[0]}` : ""}!
            Deine Antwort ist gespeichert.
          </p>
          <p className="mt-1 text-ink-2">
            <strong className="font-semibold text-ink">{LABEL[daten.antwort]}</strong> für{" "}
            {(s.mannschaften as any)?.name}: {beschreibung}
          </p>
        </div>
      </div>

      <div className="mt-6 border-t border-line pt-5">
        <p className="font-semibold">Falsch getippt?</p>
        <p className="hint mb-3">Du kannst deine Antwort hier direkt ändern:</p>
        <div className="grid gap-2">
          {andere.map((a) => (
            <a
              key={a}
              href={`/antwort?t=${baueAntwortToken(daten.spielerId, daten.spielId, a)}`}
              className={KNOPF[a].cls}
            >
              <Icon name={KNOPF[a].icon} size={18} />
              {LABEL[a]}
            </a>
          ))}
        </div>
      </div>

      <p className="hint mt-6">
        Alle deine Spieltage findest du in der App unter „Spieltagsplanung“.
      </p>
    </Rahmen>
  );
}

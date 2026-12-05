"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function MeinePraeferenzen({
  praeferenzen,
}: {
  praeferenzen: Record<string, unknown>;
}) {
  const router = useRouter();
  const supabase = createClient();
  const [nurHeim, setNurHeim] = useState(!!praeferenzen?.nur_heimspiele);
  const [keineDoppel, setKeineDoppel] = useState(
    !!praeferenzen?.keine_doppeleinsaetze
  );
  const [keineMails, setKeineMails] = useState(!!praeferenzen?.keine_emails);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function speichern(next: {
    nur: boolean;
    doppel: boolean;
    mails: boolean;
  }) {
    setBusy(true);
    setMsg("");
    const { error } = await supabase.rpc("set_my_praeferenzen", {
      p_praeferenzen: {
        ...praeferenzen,
        nur_heimspiele: next.nur,
        keine_doppeleinsaetze: next.doppel,
        keine_emails: next.mails,
      },
    });
    setBusy(false);
    setMsg(error ? "Fehler: " + error.message : "Gespeichert.");
    router.refresh();
  }

  return (
    <section>
      <h2 className="h-section">Meine Präferenzen</h2>
      <p className="meta mb-3">
        Hinweise für deinen Mannschaftsführer bei der Planung — keine Garantie.
      </p>
      <div className="sheet rows overflow-hidden">
        <label className="check px-4">
          <input
            type="checkbox"
            checked={nurHeim}
            disabled={busy}
            onChange={(e) => {
              setNurHeim(e.target.checked);
              speichern({
                nur: e.target.checked,
                doppel: keineDoppel,
                mails: keineMails,
              });
            }}
          />
          Nur Heimspiele
        </label>
        <label className="check px-4">
          <input
            type="checkbox"
            checked={keineDoppel}
            disabled={busy}
            onChange={(e) => {
              setKeineDoppel(e.target.checked);
              speichern({
                nur: nurHeim,
                doppel: e.target.checked,
                mails: keineMails,
              });
            }}
          />
          Keine Doppeleinsätze
        </label>
      </div>

      <h3 className="h-sub mb-2 mt-6">Benachrichtigungen</h3>
      <div className="sheet">
        <label className="check px-4">
          <input
            type="checkbox"
            checked={keineMails}
            disabled={busy}
            onChange={(e) => {
              setKeineMails(e.target.checked);
              speichern({
                nur: nurHeim,
                doppel: keineDoppel,
                mails: e.target.checked,
              });
            }}
          />
          <span>
            Keine E-Mails an mich
            <span className="block text-sm text-ink-2">
              Abfragen kommen dann nur noch per Telegram. Ohne Telegram fragt
              dich dein Mannschaftsführer persönlich.
            </span>
          </span>
        </label>
      </div>

      <p className="meta mt-2 min-h-5" role="status">
        {msg}
      </p>
    </section>
  );
}

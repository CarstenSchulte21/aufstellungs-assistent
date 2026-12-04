"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ConsentForm() {
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState("");

  async function accept() {
    setBusy(true);
    setFehler("");
    const supabase = createClient();
    const { error } = await supabase.rpc("set_dsgvo_consent");
    if (error) {
      setFehler(error.message);
      setBusy(false);
      return;
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <div className="mt-6 border-t border-line pt-4">
      <label className="check">
        <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
        <span>
          Ich habe die Informationen gelesen und willige in die Verarbeitung
          meiner Daten zu diesem Zweck ein.
        </span>
      </label>

      {fehler && (
        <p className="notice notice-nein mt-3" role="alert">
          Fehler: {fehler}
        </p>
      )}
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <button onClick={accept} disabled={!checked || busy} className="btn btn-primary">
          {busy ? "Speichern…" : "Einwilligen und starten"}
        </button>
        <form action="/auth/signout" method="post">
          <button type="submit" className="btn btn-ghost w-full">
            Abmelden
          </button>
        </form>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import AuthFrame from "@/components/AuthFrame";
import Icon from "@/components/Icon";

export default function LoginPage() {
  const [modus, setModus] = useState<"anmelden" | "registrieren" | "vergessen">(
    "anmelden"
  );
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState("");
  const [gesendet, setGesendet] = useState(false);

  async function resetSenden(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFehler("");
    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/konto`,
    });
    setBusy(false);
    if (error) setFehler("Konnte nicht gesendet werden: " + error.message);
    else setGesendet(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFehler("");
    const supabase = createClient();

    if (modus === "registrieren") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password: pw,
      });
      if (error) {
        setBusy(false);
        setFehler(
          /already registered|exists/i.test(error.message)
            ? "Für diese E-Mail gibt es schon ein Konto. Bitte melde dich an."
            : /at least/i.test(error.message)
            ? "Das Passwort muss mindestens 6 Zeichen haben."
            : "Registrierung fehlgeschlagen: " + error.message
        );
        return;
      }
      if (!data.session) {
        setBusy(false);
        setFehler(
          "Konto angelegt, aber es fehlt noch die Freigabe. Bitte melde dich beim Admin."
        );
        return;
      }
      window.location.assign("/");
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password: pw,
    });
    if (error) {
      setBusy(false);
      setFehler("E-Mail oder Passwort ist falsch.");
      return;
    }
    window.location.assign("/");
  }

  return (
    <AuthFrame
      title={
        modus === "anmelden"
          ? "Anmelden"
          : modus === "registrieren"
          ? "Konto anlegen"
          : "Passwort zurücksetzen"
      }
    >
      {modus === "vergessen" ? (
        <div className="space-y-4">
          {gesendet ? (
            <div className="notice notice-ja">
              <Icon name="check" className="mt-0.5 text-ja" />
              <div>
                <p className="font-semibold">E-Mail ist unterwegs.</p>
                <p className="mt-1">
                  Öffne den Link in der Mail — am besten in diesem Browser.
                  Danach kannst du direkt ein neues Passwort setzen.
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={resetSenden} className="space-y-4">
              <p className="text-ink-2">
                Gib deine E-Mail-Adresse ein. Wir schicken dir einen Link, mit
                dem du ein neues Passwort setzen kannst.
              </p>
              <label className="label">
                E-Mail-Adresse
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </label>
              <button type="submit" disabled={busy} className="btn btn-primary w-full">
                {busy ? "Wird gesendet…" : "Link senden"}
              </button>
              {fehler && (
                <p className="notice notice-nein" role="alert">
                  {fehler}
                </p>
              )}
            </form>
          )}
          <button
            type="button"
            onClick={() => {
              setModus("anmelden");
              setFehler("");
              setGesendet(false);
            }}
            className="link-btn -ml-2"
          >
            <Icon name="chevron-left" size={16} />
            Zurück zur Anmeldung
          </button>
          <p className="hint">
            Keine Mail bekommen? Melde dich beim Admin — er kann dir direkt ein
            neues Passwort setzen.
          </p>
        </div>
      ) : (
        <>
          <div className="seg mb-5 flex" role="group" aria-label="Anmelden oder Konto anlegen">
            <button
              type="button"
              aria-pressed={modus === "anmelden"}
              onClick={() => {
                setModus("anmelden");
                setFehler("");
              }}
            >
              Anmelden
            </button>
            <button
              type="button"
              aria-pressed={modus === "registrieren"}
              onClick={() => {
                setModus("registrieren");
                setFehler("");
              }}
            >
              Erstes Mal
            </button>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <label className="label">
              E-Mail-Adresse
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="du@verein.de"
                autoComplete="email"
              />
            </label>
            <label className="label">
              Passwort
              <input
                type="password"
                required
                minLength={6}
                value={pw}
                onChange={(e) => setPw(e.target.value)}
                placeholder={modus === "registrieren" ? "mind. 6 Zeichen" : undefined}
                autoComplete={modus === "registrieren" ? "new-password" : "current-password"}
              />
            </label>
            {fehler && (
              <p className="notice notice-nein" role="alert">
                {fehler}
              </p>
            )}
            <button type="submit" disabled={busy} className="btn btn-primary w-full">
              {busy
                ? "Bitte warten…"
                : modus === "registrieren"
                ? "Konto anlegen & anmelden"
                : "Anmelden"}
            </button>
          </form>

          {modus === "anmelden" && (
            <button
              type="button"
              onClick={() => {
                setModus("vergessen");
                setFehler("");
                setGesendet(false);
              }}
              className="link-btn -ml-2 mt-2"
            >
              Passwort vergessen?
            </button>
          )}

          <p className="hint mt-4">
            {modus === "registrieren"
              ? "Nutze die E-Mail-Adresse, die dein Mannschaftsführer hinterlegt hat — nur dann wirst du deinem Spielerprofil zugeordnet."
              : "Zum ersten Mal hier? Wechsle oben auf „Erstes Mal“ und lege dir ein Passwort an."}
          </p>
        </>
      )}
    </AuthFrame>
  );
}

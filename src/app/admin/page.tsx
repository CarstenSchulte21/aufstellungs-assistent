import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import AppShell from "@/components/AppShell";
import { navFrom } from "@/components/nav";
import Icon, { type IconName } from "@/components/Icon";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!session.isAdmin) redirect("/");

  const bereiche: { href: string; icon: IconName; titel: string; text: string }[] = [
    {
      href: "/admin/spielplan",
      icon: "calendar",
      titel: "Spielplan",
      text: "Spiele aller Mannschaften anlegen, bearbeiten und Termine ändern.",
    },
    {
      href: "/admin/stammdaten",
      icon: "users",
      titel: "Stammdaten & Meldungen",
      text: "Spieler pflegen und die Mannschaftsmeldung (Positionen, Sperrvermerk, RES) erfassen.",
    },
    {
      href: "/admin/planung",
      icon: "tally",
      titel: "Mannschaftsplanung",
      text: "Die Meldung der nächsten Halbserie planen, gegen die WTTV-Regeln prüfen und umschalten.",
    },
    {
      href: "/admin/fuehrung",
      icon: "rules",
      titel: "Mannschaftsführung",
      text: "Mannschaftsführer und Stellvertreter je Mannschaft festlegen.",
    },
    {
      href: "/admin/statistik",
      icon: "chart",
      titel: "Statistik",
      text: "Adoption, Anmelde-Aktivität und (anonyme) Seitennutzung im Überblick.",
    },
    ...(session.isOwner
      ? [
          {
            href: "/admin/admins",
            icon: "key" as IconName,
            titel: "Administratoren",
            text: "Anderen Nutzern das Admin-Recht geben oder entziehen (nur Besitzer).",
          },
        ]
      : []),
  ];

  return (
    <AppShell
      nav={navFrom(session)}
      title="Verwaltung"
      subtitle="Diese Bereiche sind nur für Admins sichtbar."
    >
      <ul className="sheet rows overflow-hidden">
        {bereiche.map((b) => (
          <li key={b.href}>
            <a href={b.href} className="row py-4">
              <span className="flex h-10 w-10 flex-none items-center justify-center rounded-lg bg-club-soft text-club">
                <Icon name={b.icon} />
              </span>
              <span className="mr-auto">
                <span className="block font-bold">{b.titel}</span>
                <span className="block text-sm text-ink-2">{b.text}</span>
              </span>
              <Icon name="chevron-right" className="text-ink-3" />
            </a>
          </li>
        ))}
      </ul>
    </AppShell>
  );
}

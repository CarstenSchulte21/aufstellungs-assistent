import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import InfoContent from "@/components/InfoContent";
import WillkommenButton from "./WillkommenButton";
import AuthFrame from "@/components/AuthFrame";

export const dynamic = "force-dynamic";

export default async function WillkommenPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const rolle = session.isAdmin
    ? "admin"
    : session.isMf
    ? "mannschaftsfuehrer"
    : "spieler";

  return (
    <AuthFrame title="Willkommen!" wide>
      <p className="mb-6 text-ink-2">
        Schön, dass du dabei bist. Hier kurz, was du mit dem
        Aufstellungs-Assistenten machen kannst:
      </p>
      <InfoContent rolle={rolle} />
      <div className="mt-8">
        <WillkommenButton />
      </div>
    </AuthFrame>
  );
}

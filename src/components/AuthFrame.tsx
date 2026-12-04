import Icon from "./Icon";

// Frame for the screens outside the app shell: login, consent, mail answer.
export default function AuthFrame({
  title,
  wide = false,
  children,
}: {
  title?: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-[100dvh] flex-col md:items-center md:justify-center md:p-8">
      <div
        className={`flex w-full flex-1 flex-col overflow-hidden bg-surface md:flex-none md:rounded-card md:border md:border-line ${
          wide ? "md:max-w-xl" : "md:max-w-md"
        }`}
      >
        <div className="on-shell bg-club px-5 pb-6 pt-[max(1.5rem,env(safe-area-inset-top))] text-white">
          <div className="flex items-center gap-2 text-club-onshell">
            <Icon name="paddle" size={22} />
            <span className="cond text-sm font-semibold">Aufstellungs-Assistent</span>
          </div>
          {title && <h1 className="mt-4 text-2xl font-bold tracking-tight">{title}</h1>}
        </div>
        <div className="flex-1 p-5 md:flex-none md:p-6">{children}</div>
      </div>
    </main>
  );
}

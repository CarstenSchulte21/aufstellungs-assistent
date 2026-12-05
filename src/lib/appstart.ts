// Does this request open the app (home screen, bookmark, mail link, fresh
// login) rather than move inside it? Told from where the request came from,
// so it needs no cookie. A reload keeps its referrer and counts as inside.
export function istAppStart(referer: string | null, host: string | null): boolean {
  if (!referer) return true;
  try {
    const von = new URL(referer);
    return von.host !== host || von.pathname.startsWith("/login");
  } catch {
    return true;
  }
}

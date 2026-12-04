import type { SessionInfo } from "@/lib/auth";

// The role flags and player id the shell needs, and nothing else of the session.
export type Nav = Pick<
  SessionInfo,
  "isAdmin" | "isMf" | "realIsAdmin" | "realIsMf" | "hatManagement" | "modus" | "spielerId"
>;

export function navFrom(s: SessionInfo): Nav {
  return {
    isAdmin: s.isAdmin,
    isMf: s.isMf,
    realIsAdmin: s.realIsAdmin,
    realIsMf: s.realIsMf,
    hatManagement: s.hatManagement,
    modus: s.modus,
    spielerId: s.spielerId,
  };
}

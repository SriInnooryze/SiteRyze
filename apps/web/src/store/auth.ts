import { create } from "zustand";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: "OWNER" | "EDITOR";
}
export interface SessionBusiness {
  id: string;
  name: string;
  type: "B2B" | "B2C";
}
export interface Session {
  accessToken: string;
  user: SessionUser;
  business: SessionBusiness;
}

interface AuthState {
  accessToken: string | null;
  user: SessionUser | null;
  business: SessionBusiness | null;
  setSession: (s: Session) => void;
  clear: () => void;
}

/**
 * The access token lives only in memory (never localStorage), so a script on the
 * page cannot read it from storage. The refresh token is an httpOnly cookie.
 */
export const useAuth = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  business: null,
  setSession: (s) => set({ accessToken: s.accessToken, user: s.user, business: s.business }),
  clear: () => set({ accessToken: null, user: null, business: null }),
}));

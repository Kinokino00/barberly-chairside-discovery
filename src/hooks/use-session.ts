import { createContext, useContext } from "react";
import type { User } from "@supabase/supabase-js";

export interface SessionState {
  user: User | null;
  isReady: boolean;
}

export const SessionContext = createContext<SessionState>({
  user: null,
  isReady: false,
});

export function useSession() {
  return useContext(SessionContext);
}

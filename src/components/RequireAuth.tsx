import type { User } from "@supabase/supabase-js";
import { useEffect, useState, type ReactNode } from "react";
import { Navigate } from "react-router-dom";

import { supabase } from "@/integrations/supabase/client";

export function RequireAuth({ children }: { children: (user: User) => ReactNode }) {
  // undefined while the session is still being checked, null when signed out.
  const [user, setUser] = useState<User | null | undefined>(undefined);

  useEffect(() => {
    let isMounted = true;
    void supabase.auth.getUser().then(({ data, error }) => {
      if (isMounted) setUser(error ? null : data.user);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  if (user === undefined) return null;
  if (user === null) return <Navigate to="/login" replace />;
  return <>{children(user)}</>;
}

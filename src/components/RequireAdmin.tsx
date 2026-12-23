import type { User } from "@supabase/supabase-js";
import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";

import { RequireAuth } from "@/components/RequireAuth";
import { useProfile } from "@/hooks/use-profile";
import { homePathForRole } from "@/lib/account-role";

function AdminOnly({ user, children }: { user: User; children: ReactNode }) {
  const { data: profile, error } = useProfile(user.id);
  if (error) return <Navigate to="/barbers" replace />;
  if (!profile) return null;
  if (profile.role !== "admin") return <Navigate to={homePathForRole(profile.role)} replace />;
  return <>{children}</>;
}

/** Convenience only: the database rules are what keep payout data from non-admins. */
export function RequireAdmin({ children }: { children: ReactNode }) {
  return <RequireAuth>{(user) => <AdminOnly user={user}>{children}</AdminOnly>}</RequireAuth>;
}

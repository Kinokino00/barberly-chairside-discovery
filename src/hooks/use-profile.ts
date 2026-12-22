import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

export async function fetchProfile(userId: string) {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, role, display_name, bank_account_name, bank_account_number")
    .eq("id", userId)
    .single();
  if (error) throw error;
  return data;
}

export function useProfile(userId: string | undefined) {
  return useQuery({
    queryKey: ["profile", userId],
    queryFn: () => fetchProfile(userId as string),
    enabled: userId !== undefined,
  });
}

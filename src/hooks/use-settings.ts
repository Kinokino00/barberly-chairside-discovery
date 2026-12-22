import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

export function usePlatformSettings() {
  return useQuery({
    queryKey: ["platform-settings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("platform_settings")
        .select("currency, slot_minutes")
        .single();
      if (error) throw error;
      return data;
    },
  });
}

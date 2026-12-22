import { supabase } from "@/integrations/supabase/client";

export const photoUrl = (path: string) =>
  supabase.storage.from("barber-photos").getPublicUrl(path).data.publicUrl;

/** Featured photos first, then the shop's own order. */
export function sortPhotos<T extends { is_featured: boolean; sort_order: number }>(photos: T[]) {
  return [...photos].sort(
    (a, b) => Number(b.is_featured) - Number(a.is_featured) || a.sort_order - b.sort_order,
  );
}

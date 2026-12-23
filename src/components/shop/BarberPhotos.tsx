import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ChangeEvent } from "react";
import { toast } from "sonner";

import type { Tables, TablesUpdate } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";
import { inputClass, secondaryButtonClass } from "./styles";

const BUCKET = "barber-photos";

export function useBarberPhotos(barberId: string) {
  return useQuery({
    queryKey: ["photos", barberId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("barber_photos")
        .select("*")
        .eq("barber_id", barberId)
        .order("sort_order")
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });
}

export function BarberPhotos({
  barberId,
  selected,
  onSelectedChange,
}: {
  barberId: string;
  /** Photo ids ticked for「AI 自動填寫」. Screen state only, never saved. */
  selected: ReadonlySet<string>;
  onSelectedChange: (next: Set<string>) => void;
}) {
  const queryClient = useQueryClient();
  const queryKey = ["photos", barberId];
  const [isUploading, setIsUploading] = useState(false);
  const { data: photos = [], error } = useBarberPhotos(barberId);
  const refresh = () => queryClient.invalidateQueries({ queryKey });
  const allSelected = photos.length > 0 && photos.every((p) => selected.has(p.id));

  const toggle = (id: string, checked: boolean) => {
    const next = new Set(selected);
    if (checked) next.add(id);
    else next.delete(id);
    onSelectedChange(next);
  };

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const files = Array.from(input.files ?? []);
    if (files.length === 0) return;
    setIsUploading(true);
    let order = photos.reduce((max, p) => Math.max(max, p.sort_order + 1), 0);

    for (const file of files) {
      // The first folder must be the barber id: the Storage policy checks ownership from it.
      const extension = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
      const path = `${barberId}/${crypto.randomUUID()}.${extension}`;
      const uploaded = await supabase.storage.from(BUCKET).upload(path, file);
      if (uploaded.error) {
        toast.error(`${file.name}: ${uploaded.error.message}`);
        continue;
      }
      const { error } = await supabase
        .from("barber_photos")
        .insert({ barber_id: barberId, storage_path: path, sort_order: order++ });
      if (error) {
        await supabase.storage.from(BUCKET).remove([path]);
        toast.error(`${file.name}: ${error.message}`);
      }
    }

    input.value = "";
    setIsUploading(false);
    await refresh();
  };

  const update = async (id: string, changes: TablesUpdate<"barber_photos">) => {
    const { error } = await supabase.from("barber_photos").update(changes).eq("id", id);
    if (error) toast.error(error.message);
    await refresh();
  };

  const move = async (index: number, offset: -1 | 1) => {
    const next = [...photos];
    const [moved] = next.splice(index, 1);
    if (!moved) return;
    next.splice(index + offset, 0, moved);
    for (const [sort_order, photo] of next.entries()) {
      if (photo.sort_order === sort_order) continue;
      const { error } = await supabase
        .from("barber_photos")
        .update({ sort_order })
        .eq("id", photo.id);
      if (error) toast.error(error.message);
    }
    await refresh();
  };

  const remove = async (photo: Tables<"barber_photos">) => {
    if (!window.confirm("刪除這張作品照？ / Delete this photo?")) return;
    const file = await supabase.storage.from(BUCKET).remove([photo.storage_path]);
    if (file.error) {
      toast.error(file.error.message);
      return;
    }
    const { error } = await supabase.from("barber_photos").delete().eq("id", photo.id);
    if (error) toast.error(error.message);
    else toggle(photo.id, false);
    await refresh();
  };

  return (
    <div className="mt-4">
      {photos.length > 0 && (
        <button
          type="button"
          onClick={() => onSelectedChange(new Set(allSelected ? [] : photos.map((p) => p.id)))}
          className={`mr-2 ${secondaryButtonClass}`}
        >
          {allSelected ? "取消全選 / Clear" : "全部選取 / Select all"}
        </button>
      )}
      <label className={`cursor-pointer ${secondaryButtonClass}`}>
        {isUploading ? "上傳中…" : "上傳作品照 / Upload photos"}
        <input
          type="file"
          accept="image/*"
          multiple
          disabled={isUploading}
          onChange={upload}
          className="sr-only"
        />
      </label>
      {error && <p className="mt-2 text-sm text-destructive">{error.message}</p>}
      <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {photos.map((photo, index) => (
          <li
            key={`${photo.id}:${photo.caption ?? ""}`}
            className="rounded-2xl border border-border p-2"
          >
            <img
              src={supabase.storage.from(BUCKET).getPublicUrl(photo.storage_path).data.publicUrl}
              alt={photo.caption ?? "作品照"}
              loading="lazy"
              className="aspect-square w-full rounded-xl object-cover"
            />
            <input
              aria-label="照片說明 / Caption"
              placeholder="說明 / Caption"
              defaultValue={photo.caption ?? ""}
              onBlur={(e) => {
                const caption = e.target.value.trim() || null;
                if (caption !== photo.caption) void update(photo.id, { caption });
              }}
              className={`mt-2 ${inputClass} !py-1 !text-sm`}
            />
            <div className="mt-2 flex items-center justify-between gap-2 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={photo.is_featured}
                  onChange={(e) => update(photo.id, { is_featured: e.target.checked })}
                />
                精選 / Featured
              </label>
              <label className="flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={selected.has(photo.id)}
                  onChange={(e) => toggle(photo.id, e.target.checked)}
                />
                AI
              </label>
            </div>
            <div className="mt-2 flex items-center justify-between text-sm">
              <span className="flex gap-3">
                <button
                  type="button"
                  aria-label="往前移"
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                  className="disabled:opacity-30"
                >
                  ←
                </button>
                <button
                  type="button"
                  aria-label="往後移"
                  disabled={index === photos.length - 1}
                  onClick={() => move(index, 1)}
                  className="disabled:opacity-30"
                >
                  →
                </button>
              </span>
              <button type="button" onClick={() => remove(photo)} className="text-destructive">
                刪除
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

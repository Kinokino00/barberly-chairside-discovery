import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { useMyBarbers } from "@/hooks/use-barbers";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { BarberPortfolio } from "./BarberPortfolio";
import {
  cardClass,
  headingClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "./styles";

function BarberForm({
  shopId,
  barber,
  onDone,
}: {
  shopId: string;
  barber?: Tables<"barbers">;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(barber?.name ?? "");
  const [intro, setIntro] = useState(barber?.intro ?? "");
  const [address, setAddress] = useState(barber?.address ?? "");
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    setIsSaving(true);
    const values = {
      name: name.trim(),
      intro: intro.trim() || null,
      address: address.trim() || null,
    };
    const { error } = barber
      ? await supabase.from("barbers").update(values).eq("id", barber.id)
      : await supabase.from("barbers").insert({ ...values, shop_id: shopId });
    setIsSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["barbers", shopId] });
    onDone();
  };

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-3">
      <label className="block">
        <span className={labelClass}>名稱 / Name</span>
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={inputClass}
        />
      </label>
      <label className="block">
        <span className={labelClass}>簡介 / Intro（選填）</span>
        <textarea
          rows={3}
          value={intro}
          onChange={(e) => setIntro(e.target.value)}
          placeholder="簡短介紹一下這位理髮師 / a short bio"
          className={inputClass}
        />
      </label>
      <label className="block">
        <span className={labelClass}>地址 / Address（選填）</span>
        <input
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          className={inputClass}
        />
      </label>
      <div className="flex gap-2">
        <button type="submit" disabled={isSaving || !name.trim()} className={primaryButtonClass}>
          {isSaving ? "儲存中…" : "儲存 / Save"}
        </button>
        <button type="button" onClick={onDone} className={secondaryButtonClass}>
          取消 / Cancel
        </button>
      </div>
    </form>
  );
}

export function MyBarbers({ shopId }: { shopId: string }) {
  const queryClient = useQueryClient();
  const { data: barbers = [], error, isPending } = useMyBarbers(shopId);
  // A barber id while editing, "new" while adding.
  const [editing, setEditing] = useState<string | null>(null);

  const remove = async (barber: Tables<"barbers">) => {
    if (!window.confirm(`刪除 ${barber.name}？服務、時段和作品照會一起刪除。`)) return;
    // Check first: the photo files below can't be restored if the delete is then refused.
    const booked = await supabase
      .from("bookings")
      .select("id, services!inner(barber_id)", { count: "exact", head: true })
      .eq("services.barber_id", barber.id);
    if (booked.error) {
      toast.error(booked.error.message);
      return;
    }
    if (booked.count) {
      toast.error("這位理髮師有預約紀錄，不能刪除。");
      return;
    }
    const photos = await supabase
      .from("barber_photos")
      .select("storage_path")
      .eq("barber_id", barber.id);
    if (photos.error) {
      toast.error(photos.error.message);
      return;
    }
    // Files go first: the Storage policy needs the barber row to still exist.
    if (photos.data.length > 0) {
      const files = await supabase.storage
        .from("barber-photos")
        .remove(photos.data.map((p) => p.storage_path));
      if (files.error) {
        toast.error(files.error.message);
        return;
      }
    }
    const { error } = await supabase.from("barbers").delete().eq("id", barber.id);
    if (error) toast.error(error.message);
    await queryClient.invalidateQueries({ queryKey: ["barbers", shopId] });
  };

  return (
    <section className={cardClass}>
      <h2 className={headingClass}>我的理髮師 / My barbers</h2>
      {error && <p className="mt-3 text-sm text-destructive">{error.message}</p>}
      {!isPending && barbers.length === 0 && (
        <p className="mt-3 text-sm text-muted-foreground">還沒有理髮師，先新增一位。</p>
      )}
      <ul className="mt-4 divide-y divide-border">
        {barbers.map((barber) => (
          <li key={barber.id} className="py-5">
            {editing === barber.id ? (
              <BarberForm shopId={shopId} barber={barber} onDone={() => setEditing(null)} />
            ) : (
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-lg font-semibold">{barber.name}</h3>
                  {barber.intro && <p className="text-sm">{barber.intro}</p>}
                  {barber.address && (
                    <p className="text-sm text-muted-foreground">{barber.address}</p>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(barber.id)}
                    className={secondaryButtonClass}
                  >
                    編輯 / Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(barber)}
                    className={secondaryButtonClass}
                  >
                    刪除 / Delete
                  </button>
                </div>
              </div>
            )}
            <BarberPortfolio shopId={shopId} barberId={barber.id} />
          </li>
        ))}
      </ul>
      {editing === "new" ? (
        <BarberForm shopId={shopId} onDone={() => setEditing(null)} />
      ) : (
        <button type="button" onClick={() => setEditing("new")} className={primaryButtonClass}>
          新增一位理髮師 / Add another barber
        </button>
      )}
    </section>
  );
}

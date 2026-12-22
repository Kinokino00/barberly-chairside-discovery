import { useQuery } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";

import { ServiceEditor } from "@/components/shop/ServiceEditor";
import { ShopLayout } from "@/components/shop/ShopLayout";
import { SlotPublisher } from "@/components/shop/SlotPublisher";
import { inputClass, labelClass } from "@/components/shop/styles";
import { useMyBarbers } from "@/hooks/use-barbers";
import { useProfile } from "@/hooks/use-profile";
import { supabase } from "@/integrations/supabase/client";

export default function ShopBookingsPage({ user }: { user: User }) {
  const profile = useProfile(user.id);
  const barbers = useMyBarbers(user.id);
  const settings = useQuery({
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
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Barberly 服務與時段";
  }, []);

  if (profile.data && profile.data.role !== "shop") return <Navigate to="/shop" replace />;

  const barber = barbers.data?.find((b) => b.id === selectedId) ?? barbers.data?.[0];
  const error = profile.error ?? barbers.error ?? settings.error;

  return (
    <ShopLayout>
      <h1 className="font-serif text-5xl font-medium tracking-[-0.045em]">服務與時段 / Schedule</h1>
      {error && <p className="text-sm text-destructive">{error.message}</p>}
      {barbers.data?.length === 0 && (
        <p>
          先到{" "}
          <Link to="/shop" className="font-medium underline">
            店家設定
          </Link>{" "}
          新增一位理髮師。
        </p>
      )}
      {barber && settings.data && (
        <>
          <label className="block max-w-sm">
            <span className={labelClass}>理髮師 / Barber</span>
            <select
              value={barber.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className={inputClass}
            >
              {barbers.data?.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          {/* Keyed by barber so half-filled forms never carry over to another barber. */}
          <ServiceEditor
            key={`services-${barber.id}`}
            barberId={barber.id}
            currency={settings.data.currency}
          />
          <SlotPublisher
            key={`slots-${barber.id}`}
            barberId={barber.id}
            slotMinutes={settings.data.slot_minutes}
          />
        </>
      )}
    </ShopLayout>
  );
}

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { BookDialog } from "@/components/booking/BookDialog";
import { PhotoCarousel } from "@/components/booking/PhotoCarousel";
import { cardClass, headingClass, primaryButtonClass } from "@/components/shop/styles";
import { SiteHeader } from "@/components/SiteHeader";
import { useProfile } from "@/hooks/use-profile";
import { useSession } from "@/hooks/use-session";
import { usePlatformSettings } from "@/hooks/use-settings";
import { supabase } from "@/integrations/supabase/client";
import { formatDay, formatPrice, formatTime, type SlotWithHold } from "@/lib/booking";
import { sortPhotos } from "@/lib/photos";

export default function BarberDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { user, isReady } = useSession();
  const { data: profile } = useProfile(user?.id);
  const settings = usePlatformSettings();
  const [dialog, setDialog] = useState<{ serviceId: string | null } | null>(null);

  const barber = useQuery({
    queryKey: ["barber", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("barbers")
        .select("id, name, intro, address, services(*), barber_photos(*)")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  // A slot is free unless a booking_slots row points at it.
  const availability = useQuery({
    queryKey: ["availability", id],
    queryFn: async (): Promise<SlotWithHold[]> => {
      const { data, error } = await supabase
        .from("bookable_slots")
        .select("id, starts_at, ends_at, booking_slots(slot_id)")
        .eq("barber_id", id)
        .gt("starts_at", new Date().toISOString())
        .order("starts_at")
        .limit(1000);
      if (error) throw error;
      return data.map(({ booking_slots, ...slot }) => ({
        ...slot,
        // One row or a list, depending on how the API reads the unique index.
        held: Array.isArray(booking_slots) ? booking_slots.length > 0 : booking_slots !== null,
      }));
    },
  });

  useEffect(() => {
    document.title = barber.data ? `Barberly ${barber.data.name}` : "Barberly";
  }, [barber.data]);

  const data = barber.data;
  const isShop = profile?.role === "shop";
  const services = [...(data?.services ?? [])].sort((a, b) => a.price - b.price);
  const freeSlots = (availability.data ?? []).filter((s) => !s.held);
  const days = new Map<string, SlotWithHold[]>();
  for (const slot of freeSlots) {
    const day = formatDay(slot.starts_at);
    days.set(day, [...(days.get(day) ?? []), slot]);
  }

  const book = (serviceId: string | null) => {
    if (!isReady) return;
    if (!user) {
      void navigate(`/login?next=${encodeURIComponent(`/barbers/${id}`)}`);
      return;
    }
    setDialog({ serviceId });
  };

  const error = barber.error ?? availability.error ?? settings.error;

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader role={profile?.role} />
      <main className="mx-auto max-w-4xl space-y-6 px-5 py-8">
        {error && <p className="text-sm text-destructive">{error.message}</p>}
        {barber.data === null && <p>找不到這位理髮師。</p>}
        {data && settings.data && (
          <>
            <PhotoCarousel photos={sortPhotos(data.barber_photos)} name={data.name} />
            <div>
              <h1 className="font-serif text-5xl font-medium tracking-[-0.045em]">{data.name}</h1>
              <p className="mt-2 text-sm text-muted-foreground">{data.address}</p>
              <p className="mt-3 leading-7">{data.intro}</p>
            </div>

            <section className={cardClass}>
              <h2 className={headingClass}>服務 / Services</h2>
              <ul className="mt-4 divide-y divide-border">
                {services.map((service) => (
                  <li key={service.id}>
                    <button
                      type="button"
                      disabled={isShop}
                      onClick={() => book(service.id)}
                      className="flex w-full items-center justify-between gap-3 py-3 text-left enabled:hover:bg-secondary"
                    >
                      <span>
                        <span className="block font-medium">{service.name}</span>
                        <span className="text-sm text-muted-foreground">
                          {service.category} · {service.required_slots} 個時段（約{" "}
                          {service.required_slots * settings.data.slot_minutes} 分鐘）
                        </span>
                      </span>
                      <span className="font-semibold">
                        {formatPrice(service.price, settings.data.currency)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => book(null)}
                disabled={isShop || services.length === 0}
                className={`mt-4 w-full ${primaryButtonClass}`}
              >
                Book 預約
              </button>
              {isShop && (
                <p className="mt-2 text-sm text-muted-foreground">
                  店家帳號不能預約，請改用顧客帳號。
                </p>
              )}
            </section>

            <section className={cardClass}>
              <h2 className={headingClass}>可預約時段 / Available</h2>
              <p className="mt-1 text-sm text-muted-foreground">台北時間</p>
              {availability.data && freeSlots.length === 0 && (
                <p className="mt-4">目前沒有可預約的時段。</p>
              )}
              {[...days].map(([day, daySlots]) => (
                <div key={day} className="mt-4">
                  <h3 className="font-semibold">{day}</h3>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {daySlots.map((slot) => (
                      <li
                        key={slot.id}
                        className="rounded-full border border-border px-3 py-1.5 text-sm"
                      >
                        {formatTime(slot.starts_at)}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>

            {dialog && (
              <BookDialog
                services={services}
                slots={availability.data ?? []}
                currency={settings.data.currency}
                slotMinutes={settings.data.slot_minutes}
                initialServiceId={dialog.serviceId}
                onClose={() => setDialog(null)}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}

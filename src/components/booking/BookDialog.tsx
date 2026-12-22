import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { primaryButtonClass, secondaryButtonClass } from "@/components/shop/styles";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import {
  errMessage,
  formatDay,
  formatPrice,
  formatTime,
  timeChipClass,
  timeOptions,
  unavailableNote,
  type SlotWithHold,
} from "@/lib/booking";
import { payForBooking } from "@/lib/checkout";

interface BookDialogProps {
  services: Tables<"services">[];
  slots: SlotWithHold[];
  currency: string;
  slotMinutes: number;
  initialServiceId: string | null;
  /** A start time already picked on the page. */
  initialStart?: SlotWithHold | undefined;
  onClose: () => void;
}

const chip = (selected: boolean) =>
  `rounded-full border px-3 py-1.5 text-sm ${selected ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-secondary"}`;

export function BookDialog({
  services,
  slots,
  currency,
  slotMinutes,
  initialServiceId,
  initialStart,
  onClose,
}: BookDialogProps) {
  const queryClient = useQueryClient();
  const [serviceId, setServiceId] = useState(initialServiceId);
  const [day, setDay] = useState<string | null>(
    initialStart ? formatDay(initialStart.starts_at) : null,
  );
  const [startId, setStartId] = useState<string | null>(initialStart?.id ?? null);
  const [isSaving, setIsSaving] = useState(false);

  const service = services.find((s) => s.id === serviceId);
  const options = service ? timeOptions(slots, service.required_slots, Date.now()) : [];
  const days = [...new Set(options.map((o) => formatDay(o.start.starts_at)))];
  const firstOpen = options.find((o) => o.run);
  const activeDay =
    day && days.includes(day) ? day : firstOpen ? formatDay(firstOpen.start.starts_at) : days[0];
  const dayOptions = options.filter((o) => formatDay(o.start.starts_at) === activeDay);
  const chosen = dayOptions.find((o) => o.start.id === startId && o.run);
  const chosenIds = new Set(chosen?.run?.map((s) => s.id));
  const last = chosen?.run?.at(-1);

  const confirm = async () => {
    if (!service || !chosen) return;
    setIsSaving(true);
    const { data: bookingId, error } = await supabase.rpc("create_booking", {
      p_service_id: service.id,
      p_start_slot_id: chosen.start.id,
    });
    await queryClient.invalidateQueries({ queryKey: ["availability"] });
    if (error) {
      setIsSaving(false);
      setStartId(null);
      toast.error(errMessage(error));
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["my-bookings"] });
    try {
      await payForBooking(bookingId);
    } catch (e) {
      toast.error(`時段已保留，但${errMessage(e)}。可到「我的預約」付款。`);
      onClose();
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogTitle>預約 / Book</DialogTitle>
        <DialogDescription>依序選服務、日期和開始時間（台北時間）。</DialogDescription>

        <div>
          <p className="mb-2 text-sm font-medium">1. 服務</p>
          <div className="flex flex-wrap gap-2">
            {services.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={s.id === serviceId}
                onClick={() => {
                  setServiceId(s.id);
                  setStartId(null);
                }}
                className={chip(s.id === serviceId)}
              >
                {s.name}
              </button>
            ))}
          </div>
          {service && (
            <p className="mt-3 text-lg font-semibold">
              {formatPrice(service.price, currency)}
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                約 {service.required_slots * slotMinutes} 分鐘
              </span>
            </p>
          )}
        </div>

        {service && !firstOpen && <p className="text-sm">這個服務目前沒有足夠的連續空檔。</p>}

        {days.length > 0 && (
          <>
            <div>
              <p className="mb-2 text-sm font-medium">2. 日期</p>
              <div className="flex flex-wrap gap-2">
                {days.map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={d === activeDay}
                    onClick={() => {
                      setDay(d);
                      setStartId(null);
                    }}
                    className={chip(d === activeDay)}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-sm font-medium">3. 開始時間</p>
              <div className="flex flex-wrap gap-2">
                {dayOptions.map(({ start, run }) => (
                  <button
                    key={start.id}
                    type="button"
                    disabled={!run}
                    aria-pressed={start.id === startId}
                    onClick={() => setStartId(start.id)}
                    className={`${timeChipClass} ${start.id === startId ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card enabled:hover:bg-secondary"} ${chosenIds.has(start.id) ? "ring-2 ring-primary ring-offset-1" : ""}`}
                  >
                    {formatTime(start.starts_at)}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{unavailableNote}</p>
            </div>
          </>
        )}

        {chosen && last && (
          <p role="status" className="rounded-2xl bg-secondary px-4 py-3 text-sm">
            你的預約：{formatDay(chosen.start.starts_at)} {formatTime(chosen.start.starts_at)}–
            {formatTime(last.ends_at)}（連續佔用 {chosen?.run?.length} 個時段）
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={secondaryButtonClass}>
            取消
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={!chosen || isSaving}
            className={primaryButtonClass}
          >
            {isSaving ? "前往付款…" : "確認並付款"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

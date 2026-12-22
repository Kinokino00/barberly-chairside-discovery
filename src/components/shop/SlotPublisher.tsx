import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { buildSlots, overlaps } from "@/lib/slots";
import {
  cardClass,
  headingClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "./styles";

const formatDay = (iso: string) =>
  new Date(iso).toLocaleDateString("zh-TW", { month: "long", day: "numeric", weekday: "short" });
const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit", hour12: false });
const toTimeValue = (iso: string) => {
  const date = new Date(iso);
  return [date.getHours(), date.getMinutes()].map((n) => String(n).padStart(2, "0")).join(":");
};
const toDateValue = (iso: string) => {
  const date = new Date(iso);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((n) => String(n).padStart(2, "0"))
    .join("-");
};

export function SlotPublisher({
  barberId,
  slotMinutes,
}: {
  barberId: string;
  slotMinutes: number;
}) {
  const queryClient = useQueryClient();
  const queryKey = ["slots", barberId];
  const [date, setDate] = useState("");
  const [from, setFrom] = useState("10:00");
  const [to, setTo] = useState("18:00");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const { data: slots = [], error } = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bookable_slots")
        .select("*")
        .eq("barber_id", barberId)
        .gte("ends_at", new Date().toISOString())
        .order("starts_at")
        .limit(1000);
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey });

  const days = new Map<string, Tables<"bookable_slots">[]>();
  for (const slot of slots) {
    const day = formatDay(slot.starts_at);
    days.set(day, [...(days.get(day) ?? []), slot]);
  }

  const reset = () => {
    setEditingId(null);
    setFrom("10:00");
    setTo("18:00");
  };

  const edit = (slot: Tables<"bookable_slots">) => {
    setEditingId(slot.id);
    setDate(toDateValue(slot.starts_at));
    setFrom(toTimeValue(slot.starts_at));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const start = new Date(`${date}T${from}`);
    if (Number.isNaN(start.getTime())) return;
    if (start.getTime() < Date.now()) {
      toast.error("不能發布過去的時間 / That time has passed");
      return;
    }
    let result;
    if (editingId) {
      const end = new Date(start.getTime() + slotMinutes * 60_000);
      const others = slots.filter((s) => s.id !== editingId);
      if (overlaps(start.getTime(), end.getTime(), others)) {
        toast.error("和其他時段重疊 / Overlaps another slot");
        return;
      }
      setIsSaving(true);
      result = await supabase
        .from("bookable_slots")
        .update({ starts_at: start.toISOString(), ends_at: end.toISOString() })
        .eq("id", editingId);
    } else {
      const rows = buildSlots(start, new Date(`${date}T${to}`), slotMinutes, slots);
      if (rows.length === 0) {
        toast.error("這段時間沒有可新增的時段 / Nothing new to publish in that range");
        return;
      }
      setIsSaving(true);
      result = await supabase
        .from("bookable_slots")
        .insert(rows.map((row) => ({ ...row, barber_id: barberId })));
    }
    setIsSaving(false);
    if (result.error) {
      toast.error(result.error.message);
      return;
    }
    toast.success("已發布 / Published");
    reset();
    await refresh();
  };

  const remove = async (ids: string[]) => {
    const { error } = await supabase.from("bookable_slots").delete().in("id", ids);
    // 23503: a booking still points at one of these rows.
    if (error) {
      toast.error(error.code === "23503" ? "有時段已被預約，不能刪除。" : error.message);
    }
    if (editingId && ids.includes(editingId)) reset();
    await refresh();
  };

  return (
    <section className={cardClass}>
      <h2 className={headingClass}>可預約時段 / Bookable slots</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        每個時段 {slotMinutes} 分鐘，選一段時間會自動切成連續的時段。
      </p>
      <form onSubmit={handleSubmit} className="mt-4 grid gap-3 sm:grid-cols-3">
        <label>
          <span className={labelClass}>日期 / Date</span>
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={inputClass}
          />
        </label>
        <label>
          <span className={labelClass}>開始 / From</span>
          <input
            type="time"
            required
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className={inputClass}
          />
        </label>
        {!editingId && (
          <label>
            <span className={labelClass}>結束 / To</span>
            <input
              type="time"
              required
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className={inputClass}
            />
          </label>
        )}
        <div className="flex gap-2 sm:col-span-3">
          <button type="submit" disabled={isSaving} className={primaryButtonClass}>
            {editingId ? "儲存時段 / Save" : "發布時段 / Publish"}
          </button>
          {editingId && (
            <button type="button" onClick={reset} className={secondaryButtonClass}>
              取消
            </button>
          )}
        </div>
      </form>
      {error && <p className="mt-3 text-sm text-destructive">{error.message}</p>}
      {[...days].map(([day, daySlots]) => (
        <div key={day} className="mt-6">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-semibold">{day}</h3>
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`刪除 ${day} 的全部時段？`))
                  void remove(daySlots.map((s) => s.id));
              }}
              className="text-sm text-destructive"
            >
              刪除整天
            </button>
          </div>
          <ul className="mt-2 flex flex-wrap gap-2">
            {daySlots.map((slot) => (
              <li
                key={slot.id}
                className="flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-sm"
              >
                <button type="button" onClick={() => edit(slot)} title="編輯 / Edit">
                  {formatTime(slot.starts_at)}–{formatTime(slot.ends_at)}
                </button>
                <button type="button" aria-label="刪除時段" onClick={() => remove([slot.id])}>
                  ×
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

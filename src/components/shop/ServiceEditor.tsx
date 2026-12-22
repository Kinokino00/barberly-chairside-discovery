import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import {
  cardClass,
  headingClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "./styles";

const CATEGORIES = ["cut", "color", "perm", "beard"];

export function ServiceEditor({ barberId, currency }: { barberId: string; currency: string }) {
  const queryClient = useQueryClient();
  const queryKey = ["services", barberId];
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("cut");
  const [price, setPrice] = useState("");
  const [requiredSlots, setRequiredSlots] = useState("1");
  const [isSaving, setIsSaving] = useState(false);
  const { data: services = [], error } = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("services")
        .select("*")
        .eq("barber_id", barberId)
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey });

  const reset = () => {
    setEditingId(null);
    setName("");
    setCategory("cut");
    setPrice("");
    setRequiredSlots("1");
  };

  const edit = (service: Tables<"services">) => {
    setEditingId(service.id);
    setName(service.name);
    setCategory(service.category);
    setPrice(String(service.price));
    setRequiredSlots(String(service.required_slots));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    setIsSaving(true);
    const values = {
      name: name.trim(),
      category,
      price: Number(price),
      required_slots: Number(requiredSlots),
    };
    const { error } = editingId
      ? await supabase.from("services").update(values).eq("id", editingId)
      : await supabase.from("services").insert({ ...values, barber_id: barberId });
    setIsSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    reset();
    await refresh();
  };

  const remove = async (service: Tables<"services">) => {
    if (!window.confirm(`刪除服務 ${service.name}？`)) return;
    const { error } = await supabase.from("services").delete().eq("id", service.id);
    // 23503: a booking, even a cancelled one, still points at this service.
    if (error) {
      toast.error(error.code === "23503" ? "這個服務有預約紀錄，不能刪除。" : error.message);
    }
    if (editingId === service.id) reset();
    await refresh();
  };

  return (
    <section className={cardClass}>
      <h2 className={headingClass}>服務與價格 / Services</h2>
      {error && <p className="mt-3 text-sm text-destructive">{error.message}</p>}
      <ul className="mt-4 divide-y divide-border">
        {services.map((service) => (
          <li key={service.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div>
              <p className="font-semibold">{service.name}</p>
              <p className="text-sm text-muted-foreground">
                {service.category} · {currency.toUpperCase()} {service.price} ·{" "}
                {service.required_slots} 個時段
              </p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => edit(service)} className={secondaryButtonClass}>
                編輯
              </button>
              <button
                type="button"
                onClick={() => remove(service)}
                className={secondaryButtonClass}
              >
                刪除
              </button>
            </div>
          </li>
        ))}
      </ul>
      <form onSubmit={handleSubmit} className="mt-4 grid gap-3 sm:grid-cols-2">
        <label>
          <span className={labelClass}>名稱 / Name</span>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputClass}
          />
        </label>
        <label>
          <span className={labelClass}>分類 / Category</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className={inputClass}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className={labelClass}>價格 / Price（{currency.toUpperCase()}）</span>
          <input
            type="number"
            required
            min={0}
            step={1}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className={inputClass}
          />
        </label>
        <label>
          <span className={labelClass}>所需時段數 / Required slots</span>
          <input
            type="number"
            required
            min={1}
            step={1}
            value={requiredSlots}
            onChange={(e) => setRequiredSlots(e.target.value)}
            className={inputClass}
          />
        </label>
        <div className="flex gap-2 sm:col-span-2">
          <button type="submit" disabled={isSaving} className={primaryButtonClass}>
            {editingId ? "儲存變更 / Save" : "新增服務 / Add service"}
          </button>
          {editingId && (
            <button type="button" onClick={reset} className={secondaryButtonClass}>
              取消
            </button>
          )}
        </div>
      </form>
    </section>
  );
}

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { RefundPanel } from "@/components/admin/RefundPanel";
import {
  cardClass,
  headingClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/shop/styles";
import { SiteHeader } from "@/components/SiteHeader";
import { usePlatformSettings } from "@/hooks/use-settings";
import { supabase } from "@/integrations/supabase/client";
import { errMessage, formatDay, formatPrice } from "@/lib/booking";
import { payoutStatusText, recoverable, sumSplits, taipeiDay } from "@/lib/payouts";

const cell = "px-2 py-2 text-left whitespace-nowrap";

async function fetchOwed() {
  const { data, error } = await supabase
    .from("owed_bookings")
    .select("*")
    .order("paid_at", { ascending: false });
  if (error) throw error;
  const ids = [...new Set(data.map((row) => row.customer_id as string))];
  const customers = ids.length
    ? await supabase.from("profiles").select("id, display_name, email").in("id", ids)
    : { data: [], error: null };
  if (customers.error) throw customers.error;
  const names = new Map(customers.data.map((c) => [c.id, c.display_name ?? c.email ?? c.id]));
  // Every column of a view is typed as nullable; these come from required columns.
  return data.map((row) => ({
    id: row.booking_id as string,
    shopId: row.shop_id as string,
    shopName: row.shop_name ?? "（未命名店家）",
    barberName: row.barber_name ?? "",
    customerId: row.customer_id as string,
    customerName: names.get(row.customer_id as string) ?? "",
    paidAt: row.paid_at as string,
    gross: row.price as number,
    platformCut: row.platform_cut as number,
    shopCut: row.shop_cut as number,
  }));
}

async function fetchPayouts() {
  const { data, error } = await supabase
    .from("payouts")
    .select("*, shop:profiles!payouts_shop_id_fkey(bank_account_name, bank_account_number)")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

/** Refunds a shop still has to give back, oldest first. */
async function fetchDebts() {
  const { data, error } = await supabase
    .from("refunds")
    .select("shop_id, shop_clawback")
    .eq("status", "done")
    .gt("shop_clawback", 0)
    .is("recovered_payout_id", null)
    .order("created_at");
  if (error) throw error;
  return data;
}

export default function AdminPayoutsPage() {
  const queryClient = useQueryClient();
  const settings = usePlatformSettings();
  const owed = useQuery({ queryKey: ["owed-bookings"], queryFn: fetchOwed });
  const payouts = useQuery({ queryKey: ["payouts"], queryFn: fetchPayouts });
  const debts = useQuery({ queryKey: ["shop-debts"], queryFn: fetchDebts });

  const [shopId, setShopId] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
  const [note, setNote] = useState("");
  const [references, setReferences] = useState<Record<string, string>>({});
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    document.title = "Barberly 撥款管理";
  }, []);

  const rows = owed.data ?? [];
  const shown = rows.filter((row) => {
    const day = taipeiDay(row.paidAt);
    return (
      (!shopId || row.shopId === shopId) &&
      (!customerId || row.customerId === customerId) &&
      (!from || day >= from) &&
      (!to || day <= to)
    );
  });
  // Only rows on screen count, so a filter never leaves something hidden in the batch.
  const selected = shown.filter((row) => checked.has(row.id));
  const selectedShop = selected[0]?.shopId;
  const total = sumSplits(selected);
  const shopDebts = (debts.data ?? [])
    .filter((debt) => debt.shop_id === (selectedShop ?? shopId))
    .map((debt) => debt.shop_clawback);
  const owedBack = shopDebts.reduce((sum, debt) => sum + debt, 0);
  const takenBack = recoverable(shopDebts, total.shopCut);
  const shops = new Map(rows.map((row) => [row.shopId, row.shopName]));
  const customers = new Map(rows.map((row) => [row.customerId, row.customerName]));
  const money = (value: number) =>
    settings.data ? formatPrice(value, settings.data.currency) : "—";

  const toggle = (id: string) => {
    const next = new Set(checked);
    if (!next.delete(id)) next.add(id);
    setChecked(next);
  };

  const selectThisMonth = () => {
    const month = taipeiDay(new Date().toISOString()).slice(0, 7);
    const ids = shown
      .filter((row) => row.shopId === shopId && taipeiDay(row.paidAt).startsWith(month))
      .map((row) => row.id);
    if (ids.length === 0) toast.info("這間店本月沒有欠款");
    setChecked(new Set(ids));
  };

  const run = async (action: () => PromiseLike<{ error: unknown }>, done: string) => {
    setIsBusy(true);
    const { error } = await action();
    if (error) toast.error(errMessage(error));
    else toast.success(done);
    await Promise.all(
      ["owed-bookings", "payouts", "shop-debts", "refundable"].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] }),
      ),
    );
    setIsBusy(false);
    return !error;
  };

  const build = async () => {
    const built = await run(
      () =>
        supabase.rpc("build_payout", {
          p_booking_ids: selected.map((row) => row.id),
          ...(note.trim() && { p_note: note.trim() }),
        }),
      "已建立撥款",
    );
    if (built) {
      setChecked(new Set());
      setNote("");
    }
  };

  const markTransferred = async (id: string) => {
    if (!window.confirm("確定已完成銀行轉帳？標記後無法取消。")) return;
    const reference = references[id]?.trim();
    await run(
      () =>
        supabase.rpc("mark_payout_transferred", {
          p_payout_id: id,
          ...(reference && { p_bank_reference: reference }),
        }),
      "已標記為已轉帳",
    );
  };

  const cancel = async (id: string) => {
    if (!window.confirm("確定要取消這筆撥款？裡面的預約會回到未撥款。")) return;
    await run(() => supabase.rpc("cancel_payout", { p_payout_id: id }), "已取消撥款");
  };

  const error = owed.error ?? payouts.error ?? debts.error ?? settings.error;

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader role="admin" />
      <main className="mx-auto max-w-6xl space-y-6 px-5 py-10 sm:px-8">
        <h1 className="font-serif text-5xl font-medium tracking-[-0.045em]">撥款管理 / Payouts</h1>
        {error && <p className="text-sm text-destructive">{errMessage(error)}</p>}

        <section className={cardClass}>
          <h2 className={headingClass}>尚未撥款 / Owed</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-4">
            {(
              [
                ["店家 / Shop", shopId, setShopId, shops],
                ["顧客 / Customer", customerId, setCustomerId, customers],
              ] as const
            ).map(([label, value, set, options]) => (
              <label key={label}>
                <span className={labelClass}>{label}</span>
                <select value={value} onChange={(e) => set(e.target.value)} className={inputClass}>
                  <option value="">全部 / All</option>
                  {[...options].map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <label>
              <span className={labelClass}>付款日起 / From</span>
              <input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className={inputClass}
              />
            </label>
            <label>
              <span className={labelClass}>付款日迄 / To</span>
              <input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className={inputClass}
              />
            </label>
          </div>
          <button
            type="button"
            disabled={!shopId}
            onClick={selectThisMonth}
            className={`mt-4 ${secondaryButtonClass}`}
          >
            全選此店本月欠款（先選店家）
          </button>

          {owed.data && shown.length === 0 ? (
            <p className="mt-4">沒有未撥款的預約。</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-muted-foreground">
                  <tr>
                    {["", "店家", "理髮師", "顧客", "付款日", "金額", "平台抽成", "應付店家"].map(
                      (title) => (
                        <th key={title} className={cell}>
                          {title}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {shown.map((row) => (
                    <tr key={row.id} className="border-t border-border">
                      <td className={cell}>
                        <input
                          type="checkbox"
                          aria-label={`選取 ${row.shopName} ${formatDay(row.paidAt)}`}
                          checked={checked.has(row.id)}
                          disabled={selectedShop !== undefined && row.shopId !== selectedShop}
                          onChange={() => toggle(row.id)}
                        />
                      </td>
                      <td className={cell}>{row.shopName}</td>
                      <td className={cell}>{row.barberName}</td>
                      <td className={cell}>{row.customerName}</td>
                      <td className={cell}>{formatDay(row.paidAt)}</td>
                      <td className={cell}>{money(row.gross)}</td>
                      <td className={cell}>{money(row.platformCut)}</td>
                      <td className={`${cell} font-semibold`}>{money(row.shopCut)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="mt-4 text-sm">
            已選 {selected.length} 筆 · 總額 {money(total.gross)} · 平台抽成{" "}
            {money(total.platformCut)}
            {takenBack > 0 && ` · 扣回退款 ${money(takenBack)}`} ·{" "}
            <strong>應付店家 {money(total.shopCut - takenBack)}</strong>
          </p>
          {owedBack > 0 && (
            <p className="mt-1 text-sm text-destructive">
              這間店有 {money(owedBack)} 退款待扣回，撥款金額夠扣時自動扣除。
            </p>
          )}
          <div className="mt-3 flex flex-col gap-3 sm:flex-row">
            <input
              aria-label="備註 / Note"
              placeholder="備註（選填）"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className={inputClass}
            />
            <button
              type="button"
              disabled={isBusy || selected.length === 0}
              onClick={build}
              className={`shrink-0 ${primaryButtonClass}`}
            >
              建立撥款 / Build payout
            </button>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className={headingClass}>撥款紀錄 / Payouts</h2>
          {payouts.data?.length === 0 && <p>還沒有撥款紀錄。</p>}
          {payouts.data?.map((payout) => (
            <article
              key={payout.id}
              className={`${cardClass} ${payout.status === "cancelled" ? "opacity-60" : ""}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <h3 className="text-lg font-semibold">
                  {payout.shop_name ?? "（未命名店家）"} · {formatDay(payout.created_at)}
                </h3>
                <span className="rounded-full bg-secondary px-3 py-1 text-sm">
                  {payoutStatusText[payout.status] ?? payout.status}
                  {payout.marked_transferred_at && ` · ${formatDay(payout.marked_transferred_at)}`}
                </span>
              </div>
              <p className="mt-2 text-sm">
                {payout.bookings_count} 筆 · 總額 {money(payout.gross)} · 平台抽成{" "}
                {money(payout.platform_cut)}
                {payout.adjustment > 0 && ` · 扣回退款 ${money(payout.adjustment)}`} ·{" "}
                <strong>應付店家 {money(payout.shop_cut)}</strong>
              </p>
              <p className="mt-1 break-words text-sm text-muted-foreground">
                匯款戶名 {payout.shop?.bank_account_name ?? "未填"} · 帳號{" "}
                {payout.shop?.bank_account_number ?? "未填"}
              </p>
              {(payout.note || payout.bank_reference) && (
                <p className="mt-1 break-words text-sm text-muted-foreground">
                  {[payout.note, payout.bank_reference && `轉帳備註 ${payout.bank_reference}`]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
              {payout.status === "pending_transfer" && (
                <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                  <input
                    aria-label="轉帳備註 / Bank reference"
                    placeholder="轉帳備註（選填）"
                    value={references[payout.id] ?? ""}
                    onChange={(e) => setReferences({ ...references, [payout.id]: e.target.value })}
                    className={inputClass}
                  />
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => markTransferred(payout.id)}
                    className={`shrink-0 ${primaryButtonClass}`}
                  >
                    標記為已轉帳
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => cancel(payout.id)}
                    className={`shrink-0 ${secondaryButtonClass}`}
                  >
                    取消
                  </button>
                </div>
              )}
            </article>
          ))}
        </section>

        <RefundPanel money={money} />
      </main>
    </div>
  );
}

import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import type { fetchProfile } from "@/hooks/use-profile";
import { supabase } from "@/integrations/supabase/client";
import { cardClass, headingClass, inputClass, labelClass, primaryButtonClass } from "./styles";

type Profile = Awaited<ReturnType<typeof fetchProfile>>;

export function PayoutSettingsForm({ profile }: { profile: Profile }) {
  const queryClient = useQueryClient();
  const [shopName, setShopName] = useState(profile.display_name ?? "");
  const [accountName, setAccountName] = useState(profile.bank_account_name ?? "");
  const [accountNumber, setAccountNumber] = useState(profile.bank_account_number ?? "");
  const [isSaving, setIsSaving] = useState(false);
  const isComplete = [shopName, accountName, accountNumber].every((v) => v.trim() !== "");

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!isComplete) return;
    setIsSaving(true);

    // Save the details first: the account only becomes a shop once they are stored.
    let { error } = await supabase
      .from("profiles")
      .update({
        display_name: shopName.trim(),
        bank_account_name: accountName.trim(),
        bank_account_number: accountNumber.trim(),
      })
      .eq("id", profile.id);
    if (!error && profile.role === "customer") {
      ({ error } = await supabase.rpc("become_shop"));
    }

    setIsSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("已儲存 / Saved");
    await queryClient.invalidateQueries({ queryKey: ["profile", profile.id] });
  };

  return (
    <form onSubmit={handleSubmit} className={cardClass}>
      <h2 className={headingClass}>撥款設定 / Payout settings</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        三個欄位都要填才算完成開店，先用測試資料即可 / use test data first
      </p>
      <div className="mt-5 space-y-4">
        <div>
          <label htmlFor="shop-name" className={labelClass}>
            店名 / Shop name
          </label>
          <input
            id="shop-name"
            required
            value={shopName}
            onChange={(e) => setShopName(e.target.value)}
            className={inputClass}
          />
          <p className="mt-1 text-xs text-muted-foreground">
            你的理髮店名稱，會顯示在撥款紀錄上 / your shop&apos;s name, shown on payout records
          </p>
        </div>
        <p className="text-xs text-muted-foreground">
          你的理髮店收款的銀行帳戶 / the bank account where your shop gets paid
        </p>
        <div>
          <label htmlFor="account-name" className={labelClass}>
            匯款戶名 / Account name
          </label>
          <input
            id="account-name"
            required
            value={accountName}
            onChange={(e) => setAccountName(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="account-number" className={labelClass}>
            匯款帳號 / Account number
          </label>
          <input
            id="account-number"
            required
            value={accountNumber}
            onChange={(e) => setAccountNumber(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>
      <button
        type="submit"
        disabled={!isComplete || isSaving}
        className={`mt-6 ${primaryButtonClass}`}
      >
        {isSaving ? "儲存中…" : "儲存 / Save"}
      </button>
    </form>
  );
}

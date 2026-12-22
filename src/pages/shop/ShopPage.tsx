import type { User } from "@supabase/supabase-js";
import { useEffect } from "react";
import { Link } from "react-router-dom";

import { MyBarbers } from "@/components/shop/MyBarbers";
import { PayoutSettingsForm } from "@/components/shop/PayoutSettingsForm";
import { ShopLayout } from "@/components/shop/ShopLayout";
import { useProfile } from "@/hooks/use-profile";

export default function ShopPage({ user }: { user: User }) {
  const { data: profile, error } = useProfile(user.id);

  useEffect(() => {
    document.title = "Barberly 店家設定";
  }, []);

  const isOnboarded =
    profile?.role === "shop" &&
    Boolean(profile.display_name && profile.bank_account_name && profile.bank_account_number);

  return (
    <ShopLayout>
      <h1 className="font-serif text-5xl font-medium tracking-[-0.045em]">
        理髮店上架 / Shop onboarding
      </h1>
      {error && <p className="text-sm text-destructive">{error.message}</p>}
      {profile && <PayoutSettingsForm profile={profile} />}
      {isOnboarded && (
        <>
          <MyBarbers shopId={user.id} />
          <Link to="/shop/bookings" className="inline-block text-sm font-medium underline">
            下一步：設定服務與可預約時段 →
          </Link>
        </>
      )}
    </ShopLayout>
  );
}

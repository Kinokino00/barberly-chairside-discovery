import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";

import { AccountBadge } from "@/components/AccountBadge";
import { Wordmark } from "@/components/Wordmark";
import { useSignOut } from "@/hooks/use-sign-out";
import { secondaryButtonClass } from "./styles";

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-full px-4 py-2 text-sm font-medium ${isActive ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground"}`;

export function ShopLayout({ children }: { children: ReactNode }) {
  const { signOut, isSigningOut } = useSignOut();

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-5 py-5">
          <Wordmark />
          <nav className="order-3 flex w-full flex-wrap gap-1">
            <NavLink to="/shop" end className={linkClass}>
              店家設定 / Shop
            </NavLink>
            <NavLink to="/shop/bookings" end className={linkClass}>
              服務與時段 / Schedule
            </NavLink>
            <NavLink to="/shop/reservations" className={linkClass}>
              預約清單 / Bookings
            </NavLink>
            <NavLink to="/shop/earnings" className={linkClass}>
              收入 / Earnings
            </NavLink>
            <NavLink to="/shop/support" className={linkClass}>
              聯繫管理員
            </NavLink>
          </nav>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <AccountBadge />
            <button
              type="button"
              onClick={signOut}
              disabled={isSigningOut}
              className={secondaryButtonClass}
            >
              {isSigningOut ? "Signing out…" : "Sign Out"}
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl space-y-6 px-5 py-10">{children}</main>
    </div>
  );
}

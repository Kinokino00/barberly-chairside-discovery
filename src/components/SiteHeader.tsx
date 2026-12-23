import { LogOut } from "lucide-react";
import { Link } from "react-router-dom";

import { AccountBadge } from "@/components/AccountBadge";
import { secondaryButtonClass } from "@/components/shop/styles";
import { Wordmark } from "@/components/Wordmark";
import { useSession } from "@/hooks/use-session";
import { useSignOut } from "@/hooks/use-sign-out";

const linkClass = "rounded-full px-3 py-2 text-sm font-medium hover:bg-secondary";

/** Header of the customer pages, for visitors and signed-in users alike. */
export function SiteHeader({ role }: { role?: string | undefined }) {
  const { user } = useSession();
  const { signOut, isSigningOut } = useSignOut();

  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-5 sm:px-8">
        <Wordmark />
        <nav className="flex flex-wrap items-center gap-1">
          <Link to="/barbers" className={linkClass}>
            理髮師 / Barbers
          </Link>
          {user ? (
            <>
              <Link to="/bookings" className={linkClass}>
                我的預約
              </Link>
              {role === "admin" && (
                <Link to="/admin/payouts" className={linkClass}>
                  撥款管理 / Payouts
                </Link>
              )}
              {role === "admin" && (
                <Link to="/admin/messages" className={linkClass}>
                  店家訊息
                </Link>
              )}
              {role && role !== "admin" && (
                <Link to="/shop" className={linkClass}>
                  {role === "shop" ? "店家管理" : "開店 / Become a shop"}
                </Link>
              )}
              <AccountBadge />
              <button
                type="button"
                onClick={signOut}
                disabled={isSigningOut}
                className={`gap-2 ${secondaryButtonClass}`}
              >
                <LogOut aria-hidden="true" className="size-4" />
                {isSigningOut ? "Signing out…" : "Sign Out"}
              </button>
            </>
          ) : (
            <Link to="/login" className={secondaryButtonClass}>
              登入 / Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

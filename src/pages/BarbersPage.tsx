import type { User } from "@supabase/supabase-js";
import { ArrowRight, CalendarDays, LogOut, Scissors } from "lucide-react";
import { useEffect } from "react";
import { Link, Navigate } from "react-router-dom";
import { toast } from "sonner";

import { Wordmark } from "@/components/Wordmark";
import { useProfile } from "@/hooks/use-profile";
import { useSignOut } from "@/hooks/use-sign-out";

export default function BarbersPage({ user }: { user: User }) {
  const { signOut, isSigningOut } = useSignOut();
  const { data: profile } = useProfile(user.id);

  useEffect(() => {
    document.title = "Your Barberly space";
  }, []);

  if (profile?.role === "shop") return <Navigate to="/shop" replace />;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 py-5 sm:flex sm:justify-between sm:px-8">
          <Wordmark />
          <div className="flex min-w-0 items-center justify-end gap-3">
            <div className="hidden min-w-0 items-center gap-2 sm:flex">
              <p className="truncate text-sm text-muted-foreground">Hi {user.email ?? "there"}</p>
            </div>
            {profile?.role === "customer" && (
              <Link
                to="/shop"
                className="inline-flex h-10 shrink-0 items-center rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground"
              >
                開店 / Become a shop
              </Link>
            )}
            <button
              type="button"
              onClick={signOut}
              disabled={isSigningOut}
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring disabled:opacity-60"
            >
              <LogOut aria-hidden="true" className="size-4" />
              {isSigningOut ? "Signing out…" : "Sign Out"}
            </button>
          </div>
          <div className="col-span-2 flex min-w-0 items-center gap-2 sm:hidden">
            <p className="truncate text-sm text-muted-foreground">Hi {user.email ?? "there"}</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-20">
        <section className="reveal overflow-hidden rounded-3xl border border-border bg-card shadow-card">
          <div className="grid lg:grid-cols-[1.25fr_0.75fr]">
            <div className="p-7 sm:p-12 lg:p-16">
              <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground">
                <Scissors aria-hidden="true" className="size-4" />
                Coming soon
              </div>
              <h1 className="mt-6 max-w-xl font-serif text-5xl font-medium leading-[0.98] tracking-[-0.045em] sm:text-6xl">
                Your next great cut is taking shape.
              </h1>
              <p className="mt-7 max-w-2xl text-base leading-8 text-muted-foreground">
                Barbers near you are coming soon — browse & booking arrive in the next milestone.
              </p>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-muted-foreground">
                附近的理髮師即將上線 — 下一個里程碑會加上瀏覽與預約功能。
              </p>
            </div>
            <div className="flex items-center justify-center bg-secondary/60 p-10 lg:p-12">
              <div className="text-center">
                <span className="mx-auto grid size-20 place-items-center rounded-full bg-card text-foreground shadow-card">
                  <CalendarDays aria-hidden="true" className="size-8" strokeWidth={1.4} />
                </span>
                <p className="mt-6 font-serif text-3xl font-medium">Good things, well made.</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  We’ll see you in the next milestone.
                </p>
              </div>
            </div>
          </div>
        </section>

        <div className="reveal reveal-delay-1 mt-6 flex justify-end">
          <button
            type="button"
            onClick={() =>
              toast.info(
                "There’s nothing else to explore just yet — the next milestone is on its way.",
              )
            }
            className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
          >
            What’s next?
            <ArrowRight aria-hidden="true" className="size-4" />
          </button>
        </div>
      </main>
    </div>
  );
}

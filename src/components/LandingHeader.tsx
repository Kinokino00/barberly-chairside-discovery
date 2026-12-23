import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";

import { useProfile } from "@/hooks/use-profile";
import { useSession } from "@/hooks/use-session";
import { homePathForRole } from "@/lib/account-role";
import { AccountBadge } from "./AccountBadge";
import { SearchField } from "./SearchField";
import { Wordmark } from "./Wordmark";

interface LandingHeaderProps {
  query: string;
  onQueryChange: (value: string) => void;
}

export function LandingHeader({ query, onQueryChange }: LandingHeaderProps) {
  const { user, isReady } = useSession();
  const isSignedIn = isReady && user !== null;
  const { data: profile } = useProfile(user?.id);

  return (
    <header className="relative z-20 border-b border-border/70 bg-background/95">
      <div className="mx-auto grid max-w-[1440px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-5 px-5 py-5 sm:px-8 md:grid-cols-[1fr_minmax(260px,380px)_1fr] md:px-10 lg:px-14">
        <Wordmark />
        <div className="order-3 col-span-2 md:order-none md:col-span-1">
          <SearchField
            id="navbar-search"
            value={query}
            onChange={onQueryChange}
            placeholder="Search barbers or styles"
          />
        </div>
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-2 justify-self-end">
          <AccountBadge />
          <Link
            to={isSignedIn ? homePathForRole(profile?.role) : "/login"}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground transition-transform hover:-translate-y-0.5 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
          >
            {isSignedIn ? "Dashboard" : "Login"}
            {isSignedIn && <ArrowUpRight aria-hidden="true" className="size-4" />}
          </Link>
        </div>
      </div>
    </header>
  );
}

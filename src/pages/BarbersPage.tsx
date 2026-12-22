import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";

import { SearchField } from "@/components/SearchField";
import { SiteHeader } from "@/components/SiteHeader";
import { useProfile } from "@/hooks/use-profile";
import { useSession } from "@/hooks/use-session";
import { supabase } from "@/integrations/supabase/client";
import { photoUrl, sortPhotos } from "@/lib/photos";

const categories = ["All", "cut", "color", "perm", "beard"] as const;
const label = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

export default function BarbersPage() {
  const { user } = useSession();
  const { data: profile } = useProfile(user?.id);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<(typeof categories)[number]>("All");

  const barbers = useQuery({
    queryKey: ["marketplace"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("barbers")
        .select(
          "id, name, intro, address, services(category), barber_photos(storage_path, is_featured, sort_order)",
        )
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    document.title = "Barberly 找理髮師";
  }, []);

  if (profile?.role === "shop") return <Navigate to="/shop" replace />;

  const needle = query.trim().toLowerCase();
  const shown = (barbers.data ?? []).filter(
    (barber) =>
      `${barber.name} ${barber.address ?? ""}`.toLowerCase().includes(needle) &&
      (category === "All" || barber.services.some((s) => s.category === category)),
  );

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader role={profile?.role} />
      <main className="mx-auto max-w-6xl space-y-6 px-5 py-10 sm:px-8">
        <h1 className="font-serif text-5xl font-medium tracking-[-0.045em]">找理髮師 / Barbers</h1>
        <div className="max-w-md">
          <SearchField
            id="barber-search"
            value={query}
            onChange={setQuery}
            placeholder="搜尋名稱或地址"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {categories.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={category === value}
              onClick={() => setCategory(value)}
              className={`rounded-full border border-border px-4 py-2 text-sm font-medium ${category === value ? "bg-primary text-primary-foreground" : "bg-card"}`}
            >
              {label(value)}
            </button>
          ))}
        </div>
        {barbers.error && <p className="text-sm text-destructive">{barbers.error.message}</p>}
        {barbers.data && shown.length === 0 && <p>沒有符合的理髮師。</p>}
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((barber) => {
            const photo = sortPhotos(barber.barber_photos)[0];
            return (
              <li key={barber.id}>
                <Link
                  to={`/barbers/${barber.id}`}
                  className="block h-full overflow-hidden rounded-3xl border border-border bg-card shadow-card transition-transform hover:-translate-y-1"
                >
                  <div className="aspect-[4/5] bg-secondary">
                    {photo && (
                      <img
                        src={photoUrl(photo.storage_path)}
                        alt={`${barber.name} 的作品照`}
                        loading="lazy"
                        className="size-full object-cover"
                      />
                    )}
                  </div>
                  <div className="p-5">
                    <h2 className="font-serif text-3xl font-semibold">{barber.name}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">{barber.address}</p>
                    <p className="mt-2 line-clamp-2 text-sm">{barber.intro}</p>
                    <p className="mt-3 flex flex-wrap gap-1.5">
                      {[...new Set(barber.services.map((s) => s.category))].map((value) => (
                        <span key={value} className="rounded-full bg-secondary px-2.5 py-1 text-xs">
                          {label(value)}
                        </span>
                      ))}
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </main>
    </div>
  );
}

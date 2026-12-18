import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { BadgeCheck, CalendarCheck, ShieldCheck, Star } from "lucide-react";
import { z } from "zod";

import { BarberCard } from "@/components/BarberCard";
import { LandingHeader } from "@/components/LandingHeader";
import { SearchField } from "@/components/SearchField";
import heroCopper from "@/assets/hero-copper-bob.jpg.asset.json";
import heroFade from "@/assets/hero-precision-fade.jpg.asset.json";
import { barbers, serviceFilters, type ServiceFilter } from "@/data/barbers";
import { filterBarbers } from "@/lib/barber-search";

const landingSearchSchema = z.object({
  q: z.string().default("").catch(""),
  service: z.string().default("All").catch("All"),
});

const features = [
  { label: "Verified Barbers", icon: BadgeCheck },
  { label: "Instant Booking", icon: CalendarCheck },
  { label: "Secure Payment", icon: ShieldCheck },
  { label: "Top-Rated Styles", icon: Star },
];

const partnerSalons = ["HUSH", "GOODFORM", "NORTH ROOM", "FADED.", "MISTER & CO."];

export const Route = createFileRoute("/")({
  validateSearch: landingSearchSchema,
  head: () => ({
    meta: [
      { title: "Barberly — Find your barber. Love your hair." },
      {
        name: "description",
        content: "Discover trusted barbers and hair stylists, compare their craft, and find your next look with Barberly.",
      },
      { property: "og:title", content: "Barberly — Style with Confident Hair" },
      {
        property: "og:description",
        content: "A considered way to discover your next barber and book with confidence.",
      },
      { property: "og:type", content: "website" },
      { property: "og:image", content: heroCopper.url },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: heroCopper.url },
    ],
  }),
  component: LandingPage,
});

function LandingPage() {
  const { q, service } = Route.useSearch();
  const navigate = useNavigate({ from: "/" });
  const activeService: ServiceFilter = serviceFilters.includes(service as ServiceFilter)
    ? (service as ServiceFilter)
    : "All";
  const filteredBarbers = filterBarbers(barbers, q, activeService);

  const updateQuery = (value: string) => {
    void navigate({
      to: ".",
      replace: true,
      search: (previous) => ({ ...previous, q: value }),
    });
  };

  const updateService = (value: ServiceFilter) => {
    void navigate({
      to: ".",
      replace: true,
      search: (previous) => ({ ...previous, service: value }),
    });
  };

  const scrollToPopular = () => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("popular")?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
  };

  return (
    <div className="min-h-screen overflow-hidden bg-background text-foreground">
      <LandingHeader query={q} onQueryChange={updateQuery} />

      <main>
        <section className="mx-auto max-w-[1440px] px-5 pb-16 pt-12 sm:px-8 sm:pt-16 md:px-10 lg:px-14 lg:pb-24 lg:pt-20">
          <div className="grid grid-cols-2 items-center gap-4 sm:gap-6 lg:grid-cols-[0.8fr_1.5fr_0.8fr] lg:gap-10">
            <div className="reveal reveal-delay-1 order-2 col-span-1 lg:order-1 lg:mt-20">
              <div className="aspect-[3/4] overflow-hidden rounded-b-3xl rounded-t-[8rem] bg-secondary sm:rounded-t-[10rem]">
                <img
                  src={heroCopper.url}
                  alt="A precise copper bob created by an expert stylist"
                  width={1104}
                  height={1472}
                  fetchPriority="high"
                  className="size-full object-cover"
                />
              </div>
              <p className="mt-4 hidden text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground sm:block">
                Precision cuts · Personal style
              </p>
            </div>

            <div className="reveal order-1 col-span-2 text-center lg:order-2 lg:col-span-1">
              <div className="mb-6 flex items-center justify-center gap-3 text-xs font-semibold uppercase tracking-[0.28em] text-muted-foreground">
                <span className="h-px w-8 bg-border" />
                New Look
                <span className="h-px w-8 bg-border" />
              </div>
              <h1 className="font-serif text-[clamp(3.8rem,8.2vw,7.8rem)] font-medium leading-[0.87] tracking-[-0.055em] text-foreground">
                <span className="block">Style with</span>
                <span className="mt-2 block font-medium italic">Confident Hair</span>
              </h1>
              <p className="mx-auto mt-7 max-w-md text-sm leading-7 text-muted-foreground sm:text-base">
                Good hair changes everything. Meet trusted barbers who understand your look, your routine, and you.
              </p>
            </div>

            <div className="reveal reveal-delay-2 order-3 col-span-1 lg:order-3">
              <div className="aspect-[3/4] overflow-hidden rounded-b-3xl rounded-t-[8rem] bg-secondary sm:rounded-t-[10rem]">
                <img
                  src={heroFade.url}
                  alt="A barber carefully finishing a client's textured fade"
                  width={1104}
                  height={1472}
                  fetchPriority="high"
                  className="size-full object-cover"
                />
              </div>
              <p className="mt-4 hidden text-right text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground sm:block">
                Real craft · Remarkable people
              </p>
            </div>
          </div>

          <div className="reveal reveal-delay-2 mx-auto mt-12 max-w-3xl sm:mt-14">
            <SearchField
              id="hero-search"
              value={q}
              onChange={updateQuery}
              onEnter={scrollToPopular}
              placeholder="Find your stylist or search a style"
              variant="hero"
            />
            <div className="mt-5 flex flex-wrap justify-center gap-2" aria-label="Filter by service">
              {serviceFilters.map((filter) => (
                <button
                  key={filter}
                  type="button"
                  aria-pressed={activeService === filter}
                  onClick={() => updateService(filter)}
                  className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring ${
                    activeService === filter
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:border-ring hover:text-foreground"
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section aria-label="Partner salons" className="border-y border-border/80 bg-secondary/45">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-10 overflow-x-auto px-5 py-7 sm:px-8 md:px-10 lg:px-14">
            {partnerSalons.map((partner, index) => (
              <span
                key={partner}
                className={`shrink-0 whitespace-nowrap text-muted-foreground/75 ${
                  index % 2 === 0
                    ? "font-serif text-xl font-semibold tracking-[-0.02em]"
                    : "text-sm font-semibold tracking-[0.16em]"
                }`}
              >
                {partner}
              </span>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 md:px-10 lg:px-14 lg:py-24">
          <div className="reveal mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground">Why Barberly</p>
            <h2 className="mt-3 font-serif text-4xl font-medium tracking-[-0.035em] sm:text-5xl">
              Best booking experience
            </h2>
          </div>
          <div className="reveal reveal-delay-1 mt-10 grid grid-cols-2 overflow-hidden rounded-3xl border border-border/80 bg-card shadow-card lg:grid-cols-4">
            {features.map(({ label, icon: Icon }, index) => (
              <div
                key={label}
                className={`flex min-h-36 flex-col items-center justify-center gap-4 px-4 py-7 text-center ${
                  index % 2 === 0 ? "border-r border-border/80" : ""
                } ${index < 2 ? "border-b border-border/80 lg:border-b-0" : ""} ${
                  index === 1 ? "lg:border-r lg:border-border/80" : ""
                } ${index === 2 ? "lg:border-r lg:border-border/80" : ""}`}
              >
                <span className="grid size-11 place-items-center rounded-full bg-secondary text-foreground">
                  <Icon aria-hidden="true" className="size-5" strokeWidth={1.7} />
                </span>
                <span className="text-sm font-semibold sm:text-base">{label}</span>
              </div>
            ))}
          </div>
        </section>

        <section id="popular" className="scroll-mt-6 bg-secondary/45 py-16 lg:py-24">
          <div className="mx-auto max-w-[1440px] px-5 sm:px-8 md:px-10 lg:px-14">
            <div className="reveal flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground">Meet your next barber</p>
                <h2 className="mt-3 font-serif text-5xl font-medium tracking-[-0.04em] sm:text-6xl">Popular</h2>
              </div>
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {filteredBarbers.length} {filteredBarbers.length === 1 ? "barber" : "barbers"} to discover
              </p>
            </div>

            {filteredBarbers.length > 0 ? (
              <div className="reveal reveal-delay-1 mt-9 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                {filteredBarbers.map((barber) => (
                  <BarberCard key={barber.id} barber={barber} />
                ))}
              </div>
            ) : (
              <div className="mt-9 rounded-3xl border border-dashed border-border bg-card px-6 py-16 text-center">
                <h3 className="font-serif text-3xl font-medium">No exact match, yet.</h3>
                <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">
                  Try another name, place, or service. Your next favorite barber may be one small search away.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    updateQuery("");
                    updateService("All");
                  }}
                  className="mt-6 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
                >
                  Clear search
                </button>
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-4 px-5 py-9 text-center sm:flex-row sm:px-8 sm:text-left md:px-10 lg:px-14">
          <span className="font-serif text-2xl font-semibold tracking-[-0.03em]">Barberly</span>
          <p className="text-xs tracking-wide text-primary-foreground/70">© 2026 Barberly</p>
        </div>
      </footer>
    </div>
  );
}

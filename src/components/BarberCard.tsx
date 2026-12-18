import { ArrowUpRight, Star } from "lucide-react";
import { toast } from "sonner";

import type { Barber } from "@/data/barbers";

interface BarberCardProps {
  barber: Barber;
}

export function BarberCard({ barber }: BarberCardProps) {
  return (
    <article className="h-full">
      <button
        type="button"
        onClick={() =>
          toast.info(`${barber.name}’s full profile and booking calendar arrive in the next milestone.`)
        }
        className="group block h-full w-full overflow-hidden rounded-3xl border border-border/80 bg-card text-left shadow-card transition-all duration-300 hover:-translate-y-1.5 hover:shadow-lift focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
        aria-label={`Preview ${barber.name} at ${barber.shop}`}
      >
        <span className="relative block aspect-[4/5] overflow-hidden bg-secondary">
          <img
            src={barber.image}
            alt={barber.imageAlt}
            width={1152}
            height={1440}
            loading="lazy"
            className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.025]"
          />
          <span className="absolute left-4 top-4 rounded-full bg-card/95 px-3 py-1.5 text-xs font-semibold text-card-foreground shadow-card">
            Popular
          </span>
        </span>
        <span className="block p-5 sm:p-6">
          <span className="flex items-start justify-between gap-3">
            <span className="min-w-0">
              <span className="block font-serif text-[1.75rem] font-semibold leading-tight tracking-[-0.025em] text-card-foreground">
                {barber.name}
              </span>
              <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
                {barber.shop} · {barber.location}
              </span>
            </span>
            <span className="mt-1 grid size-8 shrink-0 place-items-center rounded-full border border-border text-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </span>
          </span>

          <span className="mt-4 flex flex-wrap gap-1.5">
            {barber.services.map((service) => (
              <span
                key={service}
                className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground"
              >
                {service}
              </span>
            ))}
          </span>

          <span className="mt-5 flex items-end justify-between gap-3 border-t border-border/80 pt-4">
            <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Star aria-hidden="true" className="size-4 fill-rating text-rating" />
              <span className="font-semibold text-foreground">{barber.rating.toFixed(1)}</span>
              <span>({barber.reviews})</span>
            </span>
            <span className="text-sm text-muted-foreground">
              from <span className="text-lg font-semibold text-foreground">${barber.startingPrice}</span>
            </span>
          </span>
        </span>
      </button>
    </article>
  );
}

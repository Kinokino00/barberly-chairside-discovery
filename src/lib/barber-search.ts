import type { Barber, ServiceFilter } from "@/data/barbers";

export function filterBarbers(items: Barber[], query: string, service: ServiceFilter) {
  const normalizedQuery = query.trim().toLowerCase();

  return items.filter((barber) => {
    const matchesService = service === "All" || barber.services.includes(service);
    const searchableText = [barber.name, barber.shop, barber.location, ...barber.services]
      .join(" ")
      .toLowerCase();

    return matchesService && searchableText.includes(normalizedQuery);
  });
}

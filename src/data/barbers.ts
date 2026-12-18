import amaraImage from "@/assets/barber-amara.jpg.asset.json";
import julesImage from "@/assets/barber-jules.jpg.asset.json";
import marcusImage from "@/assets/barber-marcus.jpg.asset.json";
import sofiaImage from "@/assets/barber-sofia.jpg.asset.json";

export const serviceFilters = ["All", "Cut", "Color", "Perm", "Beard"] as const;

export type ServiceFilter = (typeof serviceFilters)[number];
export type Service = Exclude<ServiceFilter, "All">;

export interface Barber {
  id: string;
  name: string;
  shop: string;
  location: string;
  services: Service[];
  rating: number;
  reviews: number;
  startingPrice: number;
  image: string;
  imageAlt: string;
}

export const barbers: Barber[] = [
  {
    id: "marcus-chen",
    name: "Marcus Chen",
    shop: "Common Room",
    location: "Da’an, Taipei",
    services: ["Cut", "Color"],
    rating: 4.9,
    reviews: 128,
    startingPrice: 48,
    image: marcusImage.url,
    imageAlt: "Marcus Chen in his warm, modern barber studio",
  },
  {
    id: "sofia-reyes",
    name: "Sofia Reyes",
    shop: "Forma Hair Studio",
    location: "Silver Lake, Los Angeles",
    services: ["Cut", "Color", "Perm"],
    rating: 4.8,
    reviews: 96,
    startingPrice: 65,
    image: sofiaImage.url,
    imageAlt: "Sofia Reyes with long, softly highlighted curls",
  },
  {
    id: "jules-bennett",
    name: "Jules Bennett",
    shop: "North & Nelson",
    location: "Fitzroy, Melbourne",
    services: ["Cut", "Beard"],
    rating: 5,
    reviews: 74,
    startingPrice: 52,
    image: julesImage.url,
    imageAlt: "Jules Bennett wearing a charcoal barber apron",
  },
  {
    id: "amara-cole",
    name: "Amara Cole",
    shop: "Kindred Salon",
    location: "Peckham, London",
    services: ["Cut", "Color", "Perm"],
    rating: 4.9,
    reviews: 112,
    startingPrice: 58,
    image: amaraImage.url,
    imageAlt: "Amara Cole with sculptural natural coils",
  },
];

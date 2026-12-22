/** Role chosen on the sign-up form. The app reads the real role from `profiles.role`. */
export type AccountRole = "customer" | "shop";

export function homePathForRole(role: string | null | undefined): "/shop" | "/barbers" {
  return role === "shop" ? "/shop" : "/barbers";
}

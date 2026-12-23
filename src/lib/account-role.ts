/** Role chosen on the sign-up form. The app reads the real role from `profiles.role`. */
export type AccountRole = "customer" | "shop";

export function homePathForRole(
  role: string | null | undefined,
): "/shop" | "/admin/payouts" | "/barbers" {
  if (role === "shop") return "/shop";
  return role === "admin" ? "/admin/payouts" : "/barbers";
}

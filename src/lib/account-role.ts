export type AccountRole = "customer" | "shop";

export function accountRoleFromMetadata(metadata: Record<string, unknown> | null | undefined): AccountRole {
  return metadata?.["role"] === "shop" ? "shop" : "customer";
}

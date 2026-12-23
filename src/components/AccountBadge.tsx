import { useProfile } from "@/hooks/use-profile";
import { useSession } from "@/hooks/use-session";

const roleText: Record<string, string> = {
  customer: "顧客",
  shop: "店家",
  admin: "管理員",
};

/** Says which account and role the visitor is signed in as. */
export function AccountBadge() {
  const { user } = useSession();
  const { data: profile } = useProfile(user?.id);
  if (!user || !profile) return null;
  const name = profile.display_name ?? user.email;

  return (
    <span
      title={`目前以${roleText[profile.role] ?? profile.role}身分登入：${user.email}`}
      className="inline-flex max-w-full items-center gap-2 rounded-full border border-border bg-background py-1 pl-1 pr-3 text-sm"
    >
      <span className="shrink-0 rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">
        {roleText[profile.role] ?? profile.role}
      </span>
      <span className="max-w-48 truncate">{name}</span>
    </span>
  );
}

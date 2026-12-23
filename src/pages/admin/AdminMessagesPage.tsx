import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";

import { Conversation, fetchMessages, type Message } from "@/components/messages/Conversation";
import { cardClass } from "@/components/shop/styles";
import { SiteHeader } from "@/components/SiteHeader";
import { supabase } from "@/integrations/supabase/client";
import { errMessage } from "@/lib/booking";

async function fetchThreads() {
  const messages = await fetchMessages();
  const ids = [...new Set(messages.map((m) => m.shop_id))];
  const shops = ids.length
    ? await supabase.from("profiles").select("id, display_name, email").in("id", ids)
    : { data: [], error: null };
  if (shops.error) throw shops.error;
  const names = new Map(shops.data.map((s) => [s.id, s.display_name ?? s.email ?? s.id]));

  const threads = ids.map((shopId) => {
    const thread: Message[] = messages.filter((m) => m.shop_id === shopId);
    const last = thread[thread.length - 1] as Message;
    return {
      shopId,
      shopName: names.get(shopId) ?? shopId,
      messages: thread,
      waiting: last.sender_id === shopId,
      lastAt: last.created_at,
    };
  });
  // Unanswered first, then the most recent.
  return threads.sort(
    (a, b) => Number(b.waiting) - Number(a.waiting) || b.lastAt.localeCompare(a.lastAt),
  );
}

export default function AdminMessagesPage() {
  const threads = useQuery({
    queryKey: ["shop-messages", "all"],
    queryFn: fetchThreads,
    refetchInterval: 15_000,
  });

  useEffect(() => {
    document.title = "Barberly 店家訊息";
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader role="admin" />
      <main className="mx-auto max-w-3xl space-y-6 px-5 py-10">
        <h1 className="font-serif text-5xl font-medium tracking-[-0.045em]">店家訊息</h1>
        {threads.error && <p className="text-sm text-destructive">{errMessage(threads.error)}</p>}
        {threads.data?.length === 0 && <p>目前沒有店家留言。</p>}
        {threads.data?.map((thread) => (
          <section key={thread.shopId} className={cardClass}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">{thread.shopName}</h2>
              {thread.waiting && (
                <span className="rounded-full bg-secondary px-3 py-1 text-sm">待回覆</span>
              )}
            </div>
            <Conversation
              shopId={thread.shopId}
              messages={thread.messages}
              shopLabel={thread.shopName}
              adminLabel="我"
            />
          </section>
        ))}
      </main>
    </div>
  );
}

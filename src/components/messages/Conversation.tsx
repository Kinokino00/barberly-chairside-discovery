import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { inputClass, primaryButtonClass } from "@/components/shop/styles";
import { supabase } from "@/integrations/supabase/client";
import { errMessage, formatDay, formatTime } from "@/lib/booking";

export interface Message {
  id: string;
  shop_id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

export async function fetchMessages() {
  // Row level security gives a shop its own conversation and an admin all of them.
  const { data, error } = await supabase
    .from("shop_messages")
    .select("id, shop_id, sender_id, body, created_at")
    .order("created_at");
  if (error) throw error;
  return data;
}

interface ConversationProps {
  shopId: string;
  messages: Message[];
  /** What to call each side: whoever is reading is "我". */
  shopLabel: string;
  adminLabel: string;
}

export function Conversation({ shopId, messages, shopLabel, adminLabel }: ConversationProps) {
  const queryClient = useQueryClient();
  const [body, setBody] = useState("");
  const [isSending, setIsSending] = useState(false);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (!body.trim()) return;
    setIsSending(true);
    const { error } = await supabase
      .from("shop_messages")
      .insert({ shop_id: shopId, body: body.trim() });
    setIsSending(false);
    if (error) {
      toast.error(errMessage(error));
      return;
    }
    setBody("");
    await queryClient.invalidateQueries({ queryKey: ["shop-messages"] });
  };

  return (
    <>
      <ul className="mt-4 space-y-3">
        {messages.map((message) => {
          const fromShop = message.sender_id === message.shop_id;
          return (
            <li
              key={message.id}
              className={`rounded-2xl p-3 ${fromShop ? "bg-secondary" : "border border-border"}`}
            >
              <p className="text-xs text-muted-foreground">
                {fromShop ? shopLabel : adminLabel} · {formatDay(message.created_at)}{" "}
                {formatTime(message.created_at)}
              </p>
              <p className="mt-1 whitespace-pre-wrap break-words text-sm">{message.body}</p>
            </li>
          );
        })}
      </ul>
      <form onSubmit={send} className="mt-4 space-y-3">
        <textarea
          aria-label="訊息內容"
          placeholder="輸入訊息"
          rows={3}
          maxLength={2000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className={inputClass}
        />
        <button type="submit" disabled={isSending || !body.trim()} className={primaryButtonClass}>
          {isSending ? "傳送中…" : "送出"}
        </button>
      </form>
    </>
  );
}

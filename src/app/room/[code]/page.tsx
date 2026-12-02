"use client";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { GameScreen, useMatchSession } from "@/components/GameScreen";
import { NameGate } from "@/components/NameGate";
import { isTopicId } from "@/lib/data/topics";
import { MatchSession } from "@/lib/game/session";
import { getClientId, hostedTopic, normalizeRoomCode, useName } from "@/lib/profile";
import { getLevels } from "@/lib/progress";
import { loadQuestions } from "@/lib/questionSource";
import { BroadcastChannelTransport } from "@/lib/realtime/broadcastChannel";
import { SupabaseTransport } from "@/lib/realtime/supabaseTransport";
import { ensureAnonymousUser, getSupabase } from "@/lib/supabase";

function Room({ code, name }: { code: string; name: string }) {
  const session = useMatchSession(async () => {
    const hosted = hostedTopic(code);
    const role = hosted ? "host" : "guest";
    const clientId = getClientId();
    const uid = await ensureAnonymousUser(name);
    const sb = getSupabase();
    const transport = sb ? new SupabaseTransport(sb, code, clientId) : new BroadcastChannelTransport(code, clientId);
    const session = new MatchSession({
      transport,
      self: { id: clientId, name, levels: getLevels(), uid },
      role,
      topicId: isTopicId(hosted) ? hosted : "general",
      loadQuestions,
    });
    return { session };
  }, [code, name]);

  return <GameScreen session={session} mode="friend" code={code} />;
}

export default function RoomPage() {
  const params = useParams<{ code: string }>();
  const code = normalizeRoomCode(params.code ?? "");
  const name = useName();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) return null;
  if (!name) return <NameGate title="You've been challenged! Pick a nickname" cta="Join the match" />;
  return <Room code={code} name={name} />;
}

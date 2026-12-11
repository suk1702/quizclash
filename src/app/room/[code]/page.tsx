"use client";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { GameScreen, useMatchSession } from "@/components/GameScreen";
import { NameGate } from "@/components/NameGate";
import { isTopicId } from "@/lib/data/topics";
import { MatchSession } from "@/lib/game/session";
import { isGameMode, isMatchDifficulty } from "@/lib/game/types";
import { getClientId, hostedRoom, normalizeRoomCode, useName } from "@/lib/profile";
import { getSeen, syncSeenFromServer } from "@/lib/seen";
import { getLevels } from "@/lib/progress";
import { loadQuestions } from "@/lib/questionSource";
import { BroadcastChannelTransport } from "@/lib/realtime/broadcastChannel";
import { SupabaseTransport } from "@/lib/realtime/supabaseTransport";
import { ensureAnonymousUser, getSupabase } from "@/lib/supabase";

function Room({ code, name }: { code: string; name: string }) {
  const session = useMatchSession(async () => {
    const hosted = hostedRoom(code);
    const role = hosted ? "host" : "guest";
    const clientId = getClientId();
    const uid = await ensureAnonymousUser(name);
    await syncSeenFromServer(uid);
    const sb = getSupabase();
    const transport = sb ? new SupabaseTransport(sb, code, clientId) : new BroadcastChannelTransport(code, clientId);
    const session = new MatchSession({
      transport,
      self: { id: clientId, name, levels: getLevels(), uid },
      role,
      mode: isGameMode(hosted?.mode) ? hosted.mode : "duel",
      topicId: isTopicId(hosted?.topicId) ? hosted.topicId : "general",
      difficulty: isMatchDifficulty(hosted?.difficulty) ? hosted.difficulty : "mixed",
      loadQuestions,
      getSeen,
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
  if (!name) return <NameGate title="You've been invited! Pick a nickname" cta="Join the game" />;
  return <Room code={code} name={name} />;
}

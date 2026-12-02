"use client";
import { useParams } from "next/navigation";
import { GameScreen, useMatchSession } from "@/components/GameScreen";
import { isTopicId } from "@/lib/data/topics";
import { BOT_SKILLS, makeBotPlayer, runBot, type BotDifficulty } from "@/lib/game/bot";
import { MatchSession } from "@/lib/game/session";
import { getClientId, getName } from "@/lib/profile";
import { getLevels } from "@/lib/progress";
import { loadQuestions } from "@/lib/questionSource";
import { createLoopbackPair } from "@/lib/realtime/loopback";
import { ensureAnonymousUser } from "@/lib/supabase";

export default function BotPage() {
  const params = useParams<{ topic: string }>();
  const topicId = isTopicId(params.topic) ? params.topic : "general";

  const session = useMatchSession(async () => {
    const name = getName() || "You";
    const d = new URLSearchParams(window.location.search).get("d");
    const skill = BOT_SKILLS[(d && d in BOT_SKILLS ? d : "normal") as BotDifficulty];
    const uid = await ensureAnonymousUser(name);
    const [hostT, botT] = createLoopbackPair(40);
    const bot = makeBotPlayer();
    const stopBot = runBot(botT, bot, skill);
    const session = new MatchSession({
      transport: hostT,
      self: { id: getClientId(), name, levels: getLevels(), uid },
      role: "host",
      topicId,
      loadQuestions,
    });
    return { session, cleanup: () => { stopBot(); botT.close(); } };
  }, [topicId]);

  return <GameScreen session={session} mode="bot" />;
}

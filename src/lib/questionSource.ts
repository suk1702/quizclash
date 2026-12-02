"use client";
import { localQuestionsFor } from "./data/questions.ts";
import type { Question } from "./game/types.ts";
import { TOTAL_ROUNDS } from "./game/types.ts";
import { getSupabase } from "./supabase.ts";

/** Questions from Supabase when available (so you can add more without redeploying), else the bundled bank. */
export async function loadQuestions(topicId: string): Promise<Question[]> {
  const sb = getSupabase();
  if (sb) {
    try {
      const { data, error } = await sb
        .from("questions")
        .select("id, topic_id, prompt, options, correct_index")
        .eq("topic_id", topicId)
        .eq("active", true);
      if (!error && data && data.length >= TOTAL_ROUNDS) {
        return data.map((r) => ({
          id: String(r.id),
          topicId: r.topic_id as string,
          prompt: r.prompt as string,
          options: r.options as string[],
          answer: r.correct_index as number,
        }));
      }
    } catch {
      /* fall through */
    }
  }
  return localQuestionsFor(topicId);
}

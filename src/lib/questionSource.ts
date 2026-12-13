"use client";
import { loadLocalBank } from "./data/bank";
import type { Difficulty, Question } from "./game/types";
import { getSupabase } from "./supabase";

const DIFFS = new Set(["easy", "medium", "hard"]);

/**
 * The bundled bank, plus any questions in the Supabase `questions` table
 * (so you can add your own without redeploying). Database rows override
 * bundled ones with the same id.
 */
export async function loadQuestions(topicId: string): Promise<Question[]> {
  const local = await loadLocalBank(topicId);
  const sb = getSupabase();
  if (!sb) return local;
  try {
    const { data, error } = await sb
      .from("questions")
      .select("id, topic_id, prompt, options, correct_index, difficulty")
      .eq("topic_id", topicId)
      .eq("active", true);
    if (error || !data) {
      if (error) console.warn("[quizclash] Using bundled questions only:", error.message);
      return local;
    }
    const byId = new Map(local.map((q) => [q.id, q]));
    for (const r of data) {
      const options = r.options as string[];
      if (!Array.isArray(options) || options.length !== 4) continue;
      const id = String(r.id);
      byId.set(id, {
        id,
        tag: byId.get(id)?.tag,
        media: byId.get(id)?.media,
        topicId: r.topic_id as string,
        prompt: r.prompt as string,
        options,
        answer: r.correct_index as number,
        difficulty: (DIFFS.has(r.difficulty as string) ? r.difficulty : "medium") as Difficulty,
      });
    }
    return [...byId.values()];
  } catch {
    return local;
  }
}

export type TopicId =
  | "movies"
  | "geography"
  | "science"
  | "pop-music"
  | "video-games"
  | "general";

export interface Topic {
  id: TopicId;
  name: string;
  emoji: string;
  tagline: string;
  /** Tailwind gradient classes for cards/headers. */
  gradient: string;
  /** Solid accent colour (hex) for bars and glows. */
  accent: string;
}

export const TOPICS: Topic[] = [
  {
    id: "movies",
    name: "Movies",
    emoji: "🎬",
    tagline: "Lights, camera, trivia",
    gradient: "from-rose-500 to-orange-400",
    accent: "#fb7185",
  },
  {
    id: "geography",
    name: "Geography",
    emoji: "🌍",
    tagline: "Know your world",
    gradient: "from-emerald-500 to-teal-400",
    accent: "#34d399",
  },
  {
    id: "science",
    name: "Science",
    emoji: "🧪",
    tagline: "Atoms to galaxies",
    gradient: "from-sky-500 to-indigo-500",
    accent: "#38bdf8",
  },
  {
    id: "pop-music",
    name: "Pop Music",
    emoji: "🎤",
    tagline: "Hits and hooks",
    gradient: "from-fuchsia-500 to-pink-400",
    accent: "#e879f9",
  },
  {
    id: "video-games",
    name: "Video Games",
    emoji: "🎮",
    tagline: "Press start",
    gradient: "from-violet-500 to-purple-400",
    accent: "#a78bfa",
  },
  {
    id: "general",
    name: "General Knowledge",
    emoji: "💡",
    tagline: "A bit of everything",
    gradient: "from-amber-400 to-yellow-300",
    accent: "#fbbf24",
  },
];

export function getTopic(id: string | null | undefined): Topic {
  return TOPICS.find((t) => t.id === id) ?? TOPICS[0];
}

export function isTopicId(id: unknown): id is TopicId {
  return typeof id === "string" && TOPICS.some((t) => t.id === id);
}

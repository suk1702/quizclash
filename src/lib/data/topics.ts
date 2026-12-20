export type TopicId =
  | "movies"
  | "geography"
  | "science"
  | "pop-music"
  | "pictures"
  | "general"
  | "food"
  | "history"
  | "sports"
  | "animals";

export interface Topic {
  id: TopicId;
  name: string;
  emoji: string;
  tagline: string;
  /** Tailwind gradient classes for cards/headers. */
  gradient: string;
  /** Solid accent colour (hex) for bars and glows. */
  accent: string;
  /**
   * How many questions of each tag group go into a 7-question match. Rounds not
   * covered (or a group that runs dry) take any question from the topic.
   */
  mix?: TagMix;
}

export type TagMix = { tags: string[]; count: number }[];

/** Short labels for question tags, shown above the question. */
export const TAG_LABEL: Record<string, string> = {
  bollywood: "Bollywood",
  hollywood: "Hollywood",
  "bollywood-music": "Bollywood",
  punjabi: "Punjabi",
  global: "International",
  flag: "Flag",
  logo: "Logo",
  landmark: "Landmark",
  emoji: "Emoji puzzle",
};

export const TOPICS: Topic[] = [
  {
    id: "movies",
    name: "Movies",
    emoji: "🎬",
    tagline: "Bollywood + a dash of Hollywood",
    gradient: "from-rose-500 to-orange-400",
    accent: "#fb7185",
    // 6 Bollywood questions and exactly 1 Hollywood question per match.
    mix: [
      { tags: ["bollywood"], count: 6 },
      { tags: ["hollywood"], count: 1 },
    ],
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
    tagline: "Bollywood, Punjabi & global hits",
    gradient: "from-fuchsia-500 to-pink-400",
    accent: "#e879f9",
    // 4 Bollywood/Punjabi questions and 3 international ones per match.
    mix: [
      { tags: ["bollywood-music", "punjabi"], count: 4 },
      { tags: ["global"], count: 3 },
    ],
  },
  {
    id: "pictures",
    name: "Picture Quiz",
    emoji: "📸",
    tagline: "Flags, logos & places",
    gradient: "from-violet-500 to-purple-400",
    accent: "#a78bfa",
    // 2 flags, 2 logos, 2 landmarks and 1 emoji puzzle per match.
    mix: [
      { tags: ["flag"], count: 2 },
      { tags: ["logo"], count: 2 },
      { tags: ["landmark"], count: 2 },
      { tags: ["emoji"], count: 1 },
    ],
  },
  {
    id: "general",
    name: "General Knowledge",
    emoji: "💡",
    tagline: "A bit of everything",
    gradient: "from-amber-400 to-yellow-300",
    accent: "#fbbf24",
  },
  {
    id: "food",
    name: "Food & Drink",
    emoji: "🍕",
    tagline: "Cuisines of the world",
    gradient: "from-orange-500 to-red-400",
    accent: "#fb923c",
  },
  {
    id: "history",
    name: "History",
    emoji: "🏛️",
    tagline: "Empires, wars & legends",
    gradient: "from-stone-500 to-amber-600",
    accent: "#d6a35c",
  },
  {
    id: "sports",
    name: "Sports",
    emoji: "⚽",
    tagline: "Cricket, football & more",
    gradient: "from-lime-500 to-green-500",
    accent: "#84cc16",
  },
  {
    id: "animals",
    name: "Animals",
    emoji: "🐾",
    tagline: "Wild facts from the wild",
    gradient: "from-teal-500 to-cyan-400",
    accent: "#2dd4bf",
  },
];

export function getTopic(id: string | null | undefined): Topic {
  return TOPICS.find((t) => t.id === id) ?? TOPICS[0];
}

export function isTopicId(id: unknown): id is TopicId {
  return typeof id === "string" && TOPICS.some((t) => t.id === id);
}

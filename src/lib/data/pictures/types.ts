/** [id, difficulty, correct, wrong1, wrong2, wrong3, src, bg?, credit?] */
export type PictureRow =
  | [string, "easy" | "medium" | "hard", string, string, string, string, string]
  | [string, "easy" | "medium" | "hard", string, string, string, string, string, string]
  | [string, "easy" | "medium" | "hard", string, string, string, string, string, string, string];

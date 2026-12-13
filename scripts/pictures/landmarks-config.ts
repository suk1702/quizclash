/** Extra famous places used only as wrong answers for hard landmark questions. */
export const LANDMARK_EXTRA_NAMES = [
  "Neuschwanstein Castle", "Alhambra", "Chichen Itza", "Mont-Saint-Michel", "Forbidden City",
  "Hagia Sophia", "Brandenburg Gate", "Leaning Tower of Pisa", "Space Needle", "CN Tower",
  "Petronas Towers", "Marina Bay Sands", "Uluru", "Table Mountain", "Victoria Falls",
  "Matterhorn", "Acropolis of Athens", "Blue Mosque", "Moai statues", "Burj Al Arab",
];

/** Places that appear in each other's photos, so one is never a wrong answer for the other. */
export const LANDMARK_CONFLICTS: string[][] = [
  ["Pyramids of Giza", "Great Sphinx of Giza"],
  ["Sydney Opera House", "Sydney Harbour Bridge"],
  ["Big Ben", "Tower Bridge"],
];

import type { Difficulty, Question } from "../game/types.ts";

/**
 * Starter question bank. Format: [prompt, correctAnswer, wrong1, wrong2, wrong3].
 * The correct answer is listed first here; options are shuffled per match.
 *
 * Questions were picked to avoid facts that change over time (box-office records,
 * moon counts, console sales, etc.).
 *
 * Larger imported sets live in ./opentdb/ (see bank.ts).
 * Keep this in sync with supabase/seed.sql by running `npm run seed:generate`.
 */
type Row = [string, string, string, string, string];

const RAW: Record<string, Row[]> = {
  movies: [
    ["Which film won the very first Academy Award for Best Picture?", "Wings", "Sunrise", "The Jazz Singer", "Metropolis"],
    ["Who directed the 1993 film \"Jurassic Park\"?", "Steven Spielberg", "James Cameron", "George Lucas", "Robert Zemeckis"],
    ["In \"The Matrix\", which pill does Neo take?", "The red pill", "The blue pill", "The green pill", "The white pill"],
    ["Which hobbit does Elijah Wood play in \"The Lord of the Rings\"?", "Frodo Baggins", "Samwise Gamgee", "Bilbo Baggins", "Peregrin Took"],
    ["Which classic film features the line \"Here's looking at you, kid\"?", "Casablanca", "Gone with the Wind", "The Maltese Falcon", "Citizen Kane"],
    ["Which Pixar film follows a rat who dreams of becoming a chef?", "Ratatouille", "Up", "Cars", "Coco"],
    ["What is the name of the cowboy doll in \"Toy Story\"?", "Woody", "Buzz", "Bullseye", "Rex"],
    ["Who played Jack Dawson in \"Titanic\" (1997)?", "Leonardo DiCaprio", "Brad Pitt", "Matt Damon", "Johnny Depp"],
    ["What is the name of the fictional African nation in \"Black Panther\"?", "Wakanda", "Zamunda", "Genovia", "Sokovia"],
    ["John Williams' famous two-note theme announces danger in which film?", "Jaws", "Star Wars", "E.T.", "Superman"],
    ["\"The Godfather\" is based on a novel by which author?", "Mario Puzo", "Stephen King", "Michael Crichton", "Truman Capote"],
    ["In \"Back to the Future\", how fast must the DeLorean go to time travel?", "88 mph", "77 mph", "99 mph", "121 mph"],
    ["Which animation studio made \"Spirited Away\"?", "Studio Ghibli", "Toei Animation", "Pixar", "Madhouse"],
    ["Who played the Joker in \"The Dark Knight\" (2008)?", "Heath Ledger", "Joaquin Phoenix", "Jared Leto", "Jack Nicholson"],
    ["According to Forrest Gump, life is like a box of what?", "Chocolates", "Cookies", "Surprises", "Crayons"],
  ],
  geography: [
    ["What is the capital of Australia?", "Canberra", "Sydney", "Melbourne", "Perth"],
    ["Which is the longest river in South America?", "Amazon", "Paraná", "Orinoco", "Magdalena"],
    ["Which country has the most natural lakes?", "Canada", "Russia", "United States", "Finland"],
    ["Mount Kilimanjaro is located in which country?", "Tanzania", "Kenya", "Uganda", "Ethiopia"],
    ["What is the smallest country in the world by area?", "Vatican City", "Monaco", "San Marino", "Liechtenstein"],
    ["What is the largest hot desert on Earth?", "Sahara", "Arabian", "Gobi", "Kalahari"],
    ["Which country is famously shaped like a boot?", "Italy", "Greece", "Portugal", "Croatia"],
    ["What is the capital of Canada?", "Ottawa", "Toronto", "Vancouver", "Montreal"],
    ["Which strait separates Europe from Africa?", "Strait of Gibraltar", "Bosporus", "Strait of Hormuz", "Bering Strait"],
    ["Which is the largest ocean?", "Pacific", "Atlantic", "Indian", "Arctic"],
    ["In which country is Machu Picchu?", "Peru", "Bolivia", "Chile", "Ecuador"],
    ["Which is the largest U.S. state by area?", "Alaska", "Texas", "California", "Montana"],
    ["Which country has the largest population in Africa?", "Nigeria", "Ethiopia", "Egypt", "DR Congo"],
    ["What is the capital of Turkey?", "Ankara", "Istanbul", "Izmir", "Antalya"],
    ["Which two countries share the world's longest international border?", "Canada & USA", "Russia & Kazakhstan", "Argentina & Chile", "China & Mongolia"],
  ],
  science: [
    ["What is the chemical symbol for gold?", "Au", "Ag", "Gd", "Go"],
    ["Which planet is known as the Red Planet?", "Mars", "Venus", "Jupiter", "Mercury"],
    ["Which organelle is called the powerhouse of the cell?", "Mitochondria", "Nucleus", "Ribosome", "Golgi apparatus"],
    ["Roughly how fast does light travel in a vacuum?", "300,000 km/s", "150,000 km/s", "30,000 km/s", "3,000,000 km/s"],
    ["What is the most abundant gas in Earth's atmosphere?", "Nitrogen", "Oxygen", "Argon", "Carbon dioxide"],
    ["How many bones are in the adult human body?", "206", "208", "196", "212"],
    ["What is the pH of pure water at 25°C?", "7", "0", "5", "14"],
    ["Who developed the theory of general relativity?", "Albert Einstein", "Isaac Newton", "Niels Bohr", "Stephen Hawking"],
    ["Which mineral scores 10, the top of the Mohs hardness scale?", "Diamond", "Quartz", "Corundum", "Topaz"],
    ["What is the largest planet in our solar system?", "Jupiter", "Saturn", "Neptune", "Uranus"],
    ["Which subatomic particle carries a negative charge?", "Electron", "Proton", "Neutron", "Photon"],
    ["Which gas do plants absorb from the air for photosynthesis?", "Carbon dioxide", "Oxygen", "Nitrogen", "Hydrogen"],
    ["At sea level, water boils at what temperature in Fahrenheit?", "212°F", "100°F", "180°F", "232°F"],
    ["Which blood type is known as the universal donor?", "O negative", "AB positive", "A negative", "B positive"],
    ["What is the chemical formula for table salt?", "NaCl", "KCl", "NaOH", "CaCO₃"],
  ],
  "pop-music": [
    ["Which artist released the album \"1989\" in 2014?", "Taylor Swift", "Katy Perry", "Lady Gaga", "Adele"],
    ["Who released the best-selling album \"Thriller\"?", "Michael Jackson", "Prince", "Madonna", "Whitney Houston"],
    ["Which band recorded \"Bohemian Rhapsody\"?", "Queen", "The Beatles", "Led Zeppelin", "ABBA"],
    ["Beyoncé rose to fame as a member of which group?", "Destiny's Child", "TLC", "Spice Girls", "En Vogue"],
    ["Which singer is widely called the \"Queen of Pop\"?", "Madonna", "Britney Spears", "Cher", "Mariah Carey"],
    ["Which Ed Sheeran song opens with \"The club isn't the best place to find a lover\"?", "Shape of You", "Perfect", "Thinking Out Loud", "Photograph"],
    ["Which K-pop group released \"Dynamite\" in 2020?", "BTS", "BLACKPINK", "EXO", "TWICE"],
    ["Who sang \"Rolling in the Deep\"?", "Adele", "Amy Winehouse", "Duffy", "Florence Welch"],
    ["Complete the Billie Eilish hit title: \"bad ___\"", "guy", "girl", "idea", "romance"],
    ["\"Uptown Funk\" was a collaboration between Mark Ronson and which singer?", "Bruno Mars", "Pharrell Williams", "Justin Timberlake", "The Weeknd"],
    ["ABBA won Eurovision 1974 with which song?", "Waterloo", "Mamma Mia", "Dancing Queen", "Fernando"],
    ["Who released \"Bad Romance\" in 2009?", "Lady Gaga", "Rihanna", "Ke$ha", "Christina Aguilera"],
    ["Complete The Weeknd's 2019 hit: \"Blinding ___\"", "Lights", "Love", "Night", "Eyes"],
    ["Which boy band sang \"What Makes You Beautiful\"?", "One Direction", "Backstreet Boys", "*NSYNC", "Jonas Brothers"],
    ["How many members were in the Spice Girls?", "5", "4", "6", "3"],
  ],
  "video-games": [
    ["Which company created the Super Mario franchise?", "Nintendo", "Sega", "Sony", "Atari"],
    ["In Minecraft, which green mob sneaks up and explodes?", "Creeper", "Zombie", "Enderman", "Slime"],
    ["Master Chief is the hero of which game series?", "Halo", "Gears of War", "Destiny", "Call of Duty"],
    ["What is the name of the usual hero in \"The Legend of Zelda\"?", "Link", "Zelda", "Ganon", "Epona"],
    ["What colour is Sonic the Hedgehog?", "Blue", "Red", "Green", "Yellow"],
    ["Which of these is NOT one of Pac-Man's ghosts?", "Sparky", "Blinky", "Inky", "Clyde"],
    ["Which Epic Games title famously mixes battle royale with building?", "Fortnite", "PUBG", "Apex Legends", "Warzone"],
    ["Which Pokémon is #001 in the National Pokédex?", "Bulbasaur", "Pikachu", "Charmander", "Mew"],
    ["Tetris was created in which country?", "Soviet Union", "Japan", "United States", "United Kingdom"],
    ["In \"Among Us\", who are the Impostors trying to eliminate?", "Crewmates", "Ghosts", "Aliens", "Robots"],
    ["\"Vice City\" and \"San Andreas\" belong to which series?", "Grand Theft Auto", "Saints Row", "Mafia", "Watch Dogs"],
    ["Kratos is the protagonist of which series?", "God of War", "Devil May Cry", "Dark Souls", "Assassin's Creed"],
    ["What is the name of Mario's brother?", "Luigi", "Wario", "Toad", "Yoshi"],
    ["Which game is set in the underwater city of Rapture?", "BioShock", "Fallout 3", "Dishonored", "Half-Life 2"],
    ["The line \"The cake is a lie\" comes from which game?", "Portal", "Half-Life", "Team Fortress 2", "Left 4 Dead"],
  ],
  general: [
    ["How many continents are there?", "7", "5", "6", "8"],
    ["Who painted the Mona Lisa?", "Leonardo da Vinci", "Michelangelo", "Raphael", "Vincent van Gogh"],
    ["How many minutes are in a day?", "1,440", "1,240", "1,600", "1,460"],
    ["What is the largest animal ever known to have lived?", "Blue whale", "African elephant", "Argentinosaurus", "Whale shark"],
    ["In which year did humans first land on the Moon?", "1969", "1965", "1972", "1959"],
    ["How many sides does a hexagon have?", "6", "5", "7", "8"],
    ["What is the currency of Japan?", "Yen", "Won", "Yuan", "Ringgit"],
    ["Which language has the most native speakers?", "Mandarin Chinese", "English", "Spanish", "Hindi"],
    ["Who wrote \"Romeo and Juliet\"?", "William Shakespeare", "Charles Dickens", "Jane Austen", "Christopher Marlowe"],
    ["How many players does a soccer team have on the field?", "11", "10", "9", "12"],
    ["How many strings does a standard guitar have?", "6", "5", "7", "8"],
    ["Which famous ship sank on its maiden voyage in 1912?", "Titanic", "Lusitania", "Britannic", "Olympic"],
    ["How many hearts does an octopus have?", "3", "1", "2", "4"],
    ["What is a group of crows called?", "A murder", "A flock", "A parliament", "A pride"],
    ["What does \"www\" stand for in a website address?", "World Wide Web", "World Web Wide", "Wide World Web", "Web World Wide"],
  ],
};

/** 1-based positions of easy and hard questions per topic; everything else is medium. */
const LEVELS: Record<string, { easy: number[]; hard: number[] }> = {
  movies: { easy: [2, 3, 6, 7, 8, 10, 15], hard: [1, 11] },
  geography: { easy: [5, 6, 7, 10, 12], hard: [3, 13, 15] },
  science: { easy: [2, 3, 8, 10, 12], hard: [6, 14] },
  "pop-music": { easy: [2, 3, 8, 12, 14], hard: [6, 11] },
  "video-games": { easy: [1, 2, 5, 13], hard: [9, 14] },
  general: { easy: [1, 2, 6, 9, 10, 11], hard: [13, 14] },
};

function levelOf(topicId: string, position: number): Difficulty {
  const l = LEVELS[topicId];
  if (l?.easy.includes(position)) return "easy";
  if (l?.hard.includes(position)) return "hard";
  return "medium";
}

/** The hand-written starter questions (always bundled). */
export const STARTER_QUESTIONS: Question[] = Object.entries(RAW).flatMap(([topicId, rows]) =>
  rows.map(([prompt, correct, ...wrong], i) => ({
    id: `${topicId}-${String(i + 1).padStart(2, "0")}`,
    topicId,
    difficulty: levelOf(topicId, i + 1),
    prompt,
    options: [correct, ...wrong],
    answer: 0,
  })),
);

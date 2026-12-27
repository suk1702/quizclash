/**
 * Global brands whose logo is a symbol (no brand name or wordmark in the picture).
 * Icons come from Simple Icons (CC0). Trademarks belong to their owners; fine for
 * a free game among friends, but remove these if the app ever makes money.
 */
export type LogoCat = "tech" | "apps" | "cars" | "food" | "fashion" | "airlines" | "finance" | "games" | "travel" | "retail" | "sport";

/** [simple-icons slug, display name, category] */
type L = [string, string, LogoCat];

export const LOGO_EASY: L[] = [
  ["apple", "Apple", "tech"], ["android", "Android", "tech"], ["google", "Google", "tech"], ["googlechrome", "Google Chrome", "tech"],
  ["bluetooth", "Bluetooth", "tech"], ["tesla", "Tesla", "cars"], ["youtube", "YouTube", "apps"], ["instagram", "Instagram", "apps"],
  ["facebook", "Facebook", "apps"], ["whatsapp", "WhatsApp", "apps"], ["snapchat", "Snapchat", "apps"], ["tiktok", "TikTok", "apps"],
  ["spotify", "Spotify", "apps"], ["netflix", "Netflix", "apps"], ["gmail", "Gmail", "apps"], ["googlemaps", "Google Maps", "apps"],
  ["telegram", "Telegram", "apps"], ["pinterest", "Pinterest", "apps"], ["wikipedia", "Wikipedia", "apps"], ["playstation", "PlayStation", "games"],
  ["mcdonalds", "McDonald's", "food"], ["starbucks", "Starbucks", "food"], ["redbull", "Red Bull", "food"], ["nike", "Nike", "fashion"],
  ["adidas", "Adidas", "fashion"], ["puma", "Puma", "fashion"], ["jordan", "Air Jordan", "fashion"], ["audi", "Audi", "cars"],
  ["toyota", "Toyota", "cars"], ["volkswagen", "Volkswagen", "cars"], ["ferrari", "Ferrari", "cars"], ["honda", "Honda", "cars"],
  ["mastercard", "Mastercard", "finance"], ["bitcoin", "Bitcoin", "finance"], ["paypal", "PayPal", "finance"], ["shell", "Shell", "retail"],
  ["x", "X (Twitter)", "apps"], ["googleplay", "Google Play", "apps"], ["googledocs", "Google Docs", "apps"], ["youtubeshorts", "YouTube Shorts", "apps"],
];

export const LOGO_MEDIUM: L[] = [
  ["firefox", "Firefox", "tech"], ["safari", "Safari", "tech"], ["opera", "Opera", "tech"], ["dropbox", "Dropbox", "tech"],
  ["github", "GitHub", "tech"], ["huawei", "Huawei", "tech"], ["vodafone", "Vodafone", "tech"], ["linux", "Linux", "tech"],
  ["python", "Python", "tech"], ["wordpress", "WordPress", "tech"], ["motorola", "Motorola", "tech"], ["mcafee", "McAfee", "tech"],
  ["nvidia", "Nvidia", "tech"], ["beatsbydre", "Beats", "tech"], ["airbnb", "Airbnb", "travel"], ["tripadvisor", "Tripadvisor", "travel"],
  ["discord", "Discord", "apps"], ["reddit", "Reddit", "apps"], ["twitch", "Twitch", "apps"], ["soundcloud", "SoundCloud", "apps"],
  ["shazam", "Shazam", "apps"], ["tinder", "Tinder", "apps"], ["duolingo", "Duolingo", "apps"], ["messenger", "Messenger", "apps"],
  ["threads", "Threads", "apps"], ["googledrive", "Google Drive", "apps"], ["applemusic", "Apple Music", "apps"], ["appstore", "App Store", "apps"],
  ["waze", "Waze", "apps"], ["signal", "Signal", "apps"], ["wechat", "WeChat", "apps"], ["bluesky", "Bluesky", "apps"],
  ["vimeo", "Vimeo", "apps"], ["googlemeet", "Google Meet", "apps"], ["tumblr", "Tumblr", "apps"], ["duckduckgo", "DuckDuckGo", "apps"],
  ["steam", "Steam", "games"], ["roblox", "Roblox", "games"], ["sega", "Sega", "games"], ["atari", "Atari", "games"], ["razer", "Razer", "games"],
  ["lamborghini", "Lamborghini", "cars"], ["mitsubishi", "Mitsubishi", "cars"], ["mazda", "Mazda", "cars"], ["hyundai", "Hyundai", "cars"],
  ["chevrolet", "Chevrolet", "cars"], ["renault", "Renault", "cars"], ["citroen", "Citroën", "cars"], ["suzuki", "Suzuki", "cars"],
  ["maserati", "Maserati", "cars"], ["rollsroyce", "Rolls-Royce", "cars"], ["underarmour", "Under Armour", "fashion"], ["newbalance", "New Balance", "fashion"],
  ["nba", "NBA", "sport"], ["premierleague", "Premier League", "sport"], ["tacobell", "Taco Bell", "food"], ["monster", "Monster Energy", "food"],
  ["lufthansa", "Lufthansa", "airlines"], ["turkishairlines", "Turkish Airlines", "airlines"], ["qantas", "Qantas", "airlines"],
  ["target", "Target", "retail"], ["shopify", "Shopify", "retail"], ["etsy", "Etsy", "retail"], ["hsbc", "HSBC", "finance"],
  ["binance", "Binance", "finance"], ["ethereum", "Ethereum", "finance"],
  ["googlecalendar", "Google Calendar", "apps"], ["googletranslate", "Google Translate", "apps"], ["googlephotos", "Google Photos", "apps"], ["googlesheets", "Google Sheets", "apps"], ["googleearth", "Google Earth", "apps"], ["googleassistant", "Google Assistant", "apps"], ["youtubemusic", "YouTube Music", "apps"], ["applepodcasts", "Apple Podcasts", "apps"], ["icloud", "iCloud", "tech"], ["meta", "Meta", "tech"], ["oneplus", "OnePlus", "tech"], ["audible", "Audible", "apps"], ["viber", "Viber", "apps"], ["ubisoft", "Ubisoft", "games"], ["yamahacorporation", "Yamaha", "cars"], ["aircanada", "Air Canada", "airlines"],
];

export const LOGO_HARD: L[] = [
  ["gitlab", "GitLab", "tech"], ["html5", "HTML5", "tech"], ["ubuntu", "Ubuntu", "tech"], ["qualcomm", "Qualcomm", "tech"],
  ["norton", "Norton", "tech"], ["avast", "Avast", "tech"], ["brave", "Brave", "tech"], ["vivaldi", "Vivaldi", "tech"],
  ["operagx", "Opera GX", "tech"], ["bittorrent", "BitTorrent", "tech"], ["figma", "Figma", "apps"], ["notion", "Notion", "apps"],
  ["trello", "Trello", "apps"], ["atlassian", "Atlassian", "apps"], ["mastodon", "Mastodon", "apps"], ["deezer", "Deezer", "apps"],
  ["quora", "Quora", "apps"], ["flickr", "Flickr", "apps"], ["patreon", "Patreon", "apps"], ["kickstarter", "Kickstarter", "apps"],
  ["unity", "Unity", "games"], ["unrealengine", "Unreal Engine", "games"], ["expedia", "Expedia", "travel"], ["bookingdotcom", "Booking.com", "travel"],
  ["marriott", "Marriott", "travel"], ["deliveroo", "Deliveroo", "food"], ["doordash", "DoorDash", "food"], ["instacart", "Instacart", "food"],
  ["revolut", "Revolut", "finance"], ["stripe", "Stripe", "finance"], ["wise", "Wise", "finance"], ["klarna", "Klarna", "finance"],
  ["monzo", "Monzo", "finance"], ["barclays", "Barclays", "finance"], ["chase", "Chase", "finance"], ["bankofamerica", "Bank of America", "finance"],
  ["westernunion", "Western Union", "finance"], ["subaru", "Subaru", "cars"], ["infiniti", "Infiniti", "cars"], ["acura", "Acura", "cars"],
  ["polestar", "Polestar", "cars"], ["skoda", "Škoda", "cars"], ["seat", "SEAT", "cars"], ["opel", "Opel", "cars"],
  ["dacia", "Dacia", "cars"], ["bugatti", "Bugatti", "cars"], ["qatarairways", "Qatar Airways", "airlines"], ["ryanair", "Ryanair", "airlines"],
  ["americanairlines", "American Airlines", "airlines"], ["airfrance", "Air France", "airlines"], ["britishairways", "British Airways", "airlines"],
  ["singaporeairlines", "Singapore Airlines", "airlines"], ["boeing", "Boeing", "airlines"], ["carrefour", "Carrefour", "retail"],
  ["spacex", "SpaceX", "tech"], ["unilever", "Unilever", "retail"], ["fitbit", "Fitbit", "tech"], ["cadillac", "Cadillac", "cars"], ["bentley", "Bentley", "cars"], ["riotgames", "Riot Games", "games"], ["valorant", "Valorant", "games"], ["steamdeck", "Steam Deck", "games"], ["strava", "Strava", "apps"], ["tidal", "Tidal", "apps"], ["qq", "QQ", "apps"], ["googlegemini", "Google Gemini", "tech"], ["claude", "Claude", "tech"], ["react", "React", "tech"], ["docker", "Docker", "tech"], ["raspberrypi", "Raspberry Pi", "tech"], ["blender", "Blender", "tech"], ["debian", "Debian", "tech"], ["fedora", "Fedora", "tech"], ["swift", "Swift", "tech"], ["deutschebank", "Deutsche Bank", "finance"], ["unitedairlines", "United Airlines", "airlines"], ["southwestairlines", "Southwest Airlines", "airlines"],
];

/** Extra wrong-answer names per category (brands not used as pictures). */
export const LOGO_EXTRA_NAMES: Record<LogoCat, string[]> = {
  tech: ["Xerox", "XING", "Microsoft", "Samsung", "Intel", "Sony", "Dell", "IBM", "Oracle", "Lenovo", "Xiaomi", "Cisco"],
  apps: ["LinkedIn", "Zoom", "Skype", "Slack", "Snapchat", "Uber", "Viber"],
  cars: ["Mercedes-Benz", "BMW", "Ford", "Porsche", "Volvo", "Kia", "Nissan", "Jeep", "Fiat", "Peugeot", "Lexus", "Jaguar"],
  food: ["KFC", "Burger King", "Coca-Cola", "Pepsi", "Subway", "Domino's", "Pizza Hut", "Dunkin'", "Nestlé"],
  fashion: ["Reebok", "Asics", "Fila", "Lacoste", "Converse", "Vans", "Gucci", "Zara"],
  airlines: ["Emirates", "Delta", "KLM", "Etihad", "Air India", "Cathay Pacific", "Airbus"],
  finance: ["Visa", "American Express", "Citibank", "Coinbase", "Goldman Sachs", "Santander", "Venmo", "Cash App"],
  games: ["Nintendo", "Xbox", "Epic Games", "Ubisoft", "EA", "Capcom", "Valve"],
  travel: ["Hilton", "Skyscanner", "Trivago", "Hostelworld", "Agoda"],
  retail: ["Walmart", "IKEA", "Costco", "Tesco", "Aldi", "BP", "Esso", "Amazon"],
  sport: ["NFL", "FIFA", "UEFA", "La Liga", "Formula 1", "Olympics", "MLB"],
};

/** Dropped after review: mostly one country, or ambiguous with another answer. */
export const LOGO_DROP = new Set([
  "operagx", "html5", "chase", "bankofamerica", "instacart", "doordash", "monzo",
  "deliveroo", "tacobell", "target", "bookingdotcom",
]);

/**
 * Logos that are basically a letter. Their wrong answers all start with the same
 * letter, otherwise the letter gives the answer away.
 */
export const LETTER_LOGOS: Record<string, string> = {
  google: "G", wikipedia: "W", netflix: "N", gmail: "M", mcdonalds: "M", honda: "H",
  tesla: "T", opera: "O", motorola: "M", mcafee: "M", beats: "B", tumblr: "T",
  vimeo: "V", sega: "S", hyundai: "H", suzuki: "S", rollsroyce: "R", monsterenergy: "M",
  etsy: "E", quora: "Q", qualcomm: "Q", notion: "N", vivaldi: "V", mastodon: "M",
  kickstarter: "K", stripe: "S", revolut: "R", klarna: "K", westernunion: "W",
  seat: "S", facebook: "F", paypal: "P", pinterest: "P", bitcoin: "B", shopify: "S",
  marriott: "M", mazda: "M", unrealengine: "U", volkswagen: "V", acura: "A",
  x: "X", spacex: "X", unilever: "U", valorant: "V", bentley: "B", fedora: "F",
};

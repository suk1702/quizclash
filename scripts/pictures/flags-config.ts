/** UN member states (ISO 3166 alpha-2), grouped by how recognisable their flag is. */
export const FLAG_EASY =
  "us gb ca jp cn in br de fr it es mx ar kr ru za tr ch se gr ie pt sa il jm pk np bd dk no fi ua lb".split(" ");

export const FLAG_MEDIUM =
  "au nz nl be at pl id th eg ke lk ir iq ae cu co pe cl ve ph my sg vn mn kz ge hu cz hr is ma dz tn gh et af kh bt cy ng kp".split(" ");

/** Every other UN member is "hard". */
export const UN_MEMBERS =
  "af al dz ad ao ag ar am au at az bs bh bd bb by be bz bj bt bo ba bw br bn bg bf bi cv kh cm ca cf td cl cn co km cg cd cr ci hr cu cy cz dk dj dm do ec eg sv gq er ee sz et fj fi fr ga gm ge de gh gr gd gt gn gw gy ht hn hu is in id ir iq ie il it jm jp jo kz ke ki kp kr kw kg la lv lb ls lr ly li lt lu mg mw my mv ml mt mh mr mu mx fm md mc mn me ma mz mm na nr np nl nz ni ne ng mk no om pk pw pa pg py pe ph pl pt qa ro ru rw kn lc vc ws sm st sa sn rs sc sl sg sk si sb so za ss es lk sd sr se ch sy tj tz th tl tg to tt tn tr tm tv ug ua ae gb us uy uz vu ve vn ye zm zw".split(
    " ",
  );

/** Flags whose emblem spells out the country's name: left out so the picture never gives the answer away. */
export const FLAG_EXCLUDE = ["sv", "ni", "py", "do", "ec", "bo"];

export const NAME_OVERRIDES: Record<string, string> = {
  bn: "Brunei",
  cg: "Republic of the Congo",
  cd: "DR Congo",
  kr: "South Korea",
  kp: "North Korea",
  la: "Laos",
  fm: "Micronesia",
  md: "Moldova",
  nl: "Netherlands",
  sy: "Syria",
  gm: "Gambia",
  ae: "United Arab Emirates",
  gb: "United Kingdom",
  cz: "Czech Republic",
};

/** Flags people genuinely mix up. Medium/hard questions take wrong answers from here first. */
export const FLAG_LOOKALIKES: string[][] = [
  ["au", "nz", "tv", "fj", "gb"],
  ["td", "ro", "ad", "md", "be"],
  ["mc", "id", "pl", "sg", "at"],
  ["ie", "ci", "it", "in", "ne"],
  ["nl", "lu", "ru", "fr", "hr", "si", "sk", "rs"],
  ["no", "is", "dk", "fi", "se"],
  ["co", "ve", "ec", "am"],
  ["ml", "gn", "sn", "cm", "bj", "gh"],
  ["lt", "gh", "et", "bf", "gw"],
  ["ar", "uy", "gt", "hn", "bw", "sm"],
  ["jo", "sd", "ae", "kw", "ps"],
  ["eg", "sy", "iq", "ye"],
  ["be", "de", "ug"],
  ["at", "lv", "lb", "pe", "ca"],
  ["hu", "it", "bg", "ir", "tj", "mx"],
  ["cu", "pr", "gr", "uy", "lr", "us", "my", "pa"],
  ["kr", "jp", "bd", "pw", "la"],
  ["tr", "tn", "pk", "mv", "dz", "az"],
  ["cn", "vn", "kg", "tr", "mo"],
  ["ua", "se", "kz", "pw"],
  ["qa", "bh", "lv"],
  ["sa", "pk", "dz", "tm"],
  ["cl", "us", "lr", "cu", "pr"],
  ["ch", "dk", "to", "ge"],
  ["za", "kn", "tz", "jm", "gy", "zw"],
];

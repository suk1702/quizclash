import type { DesiRow } from "./types.ts";

/**
 * Hand-written Punjabi music questions (tag "punjabi"), used in Pop Music.
 * Covers folk, classic bhangra, 90s/2000s pop and today's Punjabi artists.
 * Format: [prompt, correct, wrong1, wrong2, wrong3]. Append new rows at the END
 * of a list so existing question ids stay stable.
 */

export const EASY: DesiRow[] = [
  ['Who sang "Tunak Tunak Tun"?', "Daler Mehndi", "Mika Singh", "Gurdas Maan", "Sukhbir"],
  ['Which artist made "Mundian To Bach Ke" a worldwide hit?', "Panjabi MC", "Bally Sagoo", "Jazzy B", "Malkit Singh"],
  ['Who sang "Brown Munde"?', "AP Dhillon", "Diljit Dosanjh", "Karan Aujla", "Sidhu Moose Wala"],
  ['Who sang "Excuses" (2020)?', "AP Dhillon", "Shubh", "Guru Randhawa", "Harrdy Sandhu"],
  ['Who sang "Lahore" (2017)?', "Guru Randhawa", "Harrdy Sandhu", "Jassie Gill", "Ammy Virk"],
  ['Who sang "Born to Shine"?', "Diljit Dosanjh", "AP Dhillon", "Guru Randhawa", "Badshah"],
  ['Which Punjabi star performed at Coachella in 2023?', "Diljit Dosanjh", "Guru Randhawa", "Badshah", "Mika Singh"],
  ['Who sang "So High" and "295"?', "Sidhu Moose Wala", "Karan Aujla", "AP Dhillon", "Shubh"],
  ['Who sang "Softly" and "Tauba Tauba"?', "Karan Aujla", "Diljit Dosanjh", "Shubh", "Guru Randhawa"],
  ['Who sang "Still Rollin" and "Elevated"?', "Shubh", "AP Dhillon", "Karan Aujla", "Imran Khan"],
  ['Who sang "Soch" and "Bijlee Bijlee"?', "Harrdy Sandhu", "Guru Randhawa", "Jassie Gill", "Ammy Virk"],
  ['Who sang "Brown Rang"?', "Yo Yo Honey Singh", "Badshah", "Bohemia", "Raftaar"],
  ['Which drum is at the heart of Bhangra music?', "Dhol", "Tabla", "Mridangam", "Damru"],
  ['Bhangra is traditionally danced to celebrate which harvest festival?', "Vaisakhi", "Pongal", "Onam", "Bihu"],
  ['Which folk dance is traditionally performed by Punjabi women?', "Giddha", "Garba", "Lavani", "Ghoomar"],
  ['"Tauba Tauba" (2024) features in which film starring Vicky Kaushal?', "Bad Newz", "Sam Bahadur", "Zara Hatke Zara Bachke", "Chhaava"],
  ['Daler Mehndi\'s younger brother is which singer?', "Mika Singh", "Sukhbir", "Jazzy B", "Hans Raj Hans"],
  ['Who sang "High Rated Gabru"?', "Guru Randhawa", "Diljit Dosanjh", "Harrdy Sandhu", "Gippy Grewal"],
  ['Who sang "Proper Patola" with Badshah?', "Diljit Dosanjh", "Guru Randhawa", "Mika Singh", "Jazzy B"],
  ['What was the name of Diljit Dosanjh\'s 2024 world tour?', "Dil-Luminati", "G.O.A.T. Tour", "Born to Shine", "Moonchild Era"],
  ['Who sang "Kya Baat Ay" (2018)?', "Harrdy Sandhu", "Guru Randhawa", "Jassie Gill", "Ammy Virk"],
  ['Who sang "Lover" (2021)?', "Diljit Dosanjh", "AP Dhillon", "Harrdy Sandhu", "Guru Randhawa"],
  ['Which Punjabi singer-actor starred in "Jatt & Juliet"?', "Diljit Dosanjh", "Gippy Grewal", "Ammy Virk", "Babbu Maan"],
  ['Who sang "Suit Suit" in "Hindi Medium"?', "Guru Randhawa", "Badshah", "Harrdy Sandhu", "Yo Yo Honey Singh"],
];

export const MEDIUM: DesiRow[] = [
  ['Who sang "Bolo Ta Ra Ra"?', "Daler Mehndi", "Mika Singh", "Sukhwinder Singh", "Malkit Singh"],
  ['Who sang "Sawan Mein Lag Gayi Aag"?', "Mika Singh", "Daler Mehndi", "Sukhbir", "Jazzy B"],
  ['Who sang the 90s bhangra-pop hit "Oh Ho Ho Ho"?', "Sukhbir", "Daler Mehndi", "Bally Sagoo", "Hans Raj Hans"],
  ['Which singer is known as the "Crown Prince of Bhangra"?', "Jazzy B", "Daler Mehndi", "Gurdas Maan", "Malkit Singh"],
  ['Amar Singh Chamkila was popularly called the "Elvis of..."?', "Punjab", "Lahore", "Amritsar", "Bhangra"],
  ['Which actor played the title role in "Amar Singh Chamkila" (2024)?', "Diljit Dosanjh", "Gippy Grewal", "Ammy Virk", "Rajkummar Rao"],
  ['Who sang "Ki Banu Duniya Da" with Diljit Dosanjh on Coke Studio?', "Gurdas Maan", "Hans Raj Hans", "Wadali Brothers", "Babbu Maan"],
  ['Who sang the classic "Dil Da Mamla Hai"?', "Gurdas Maan", "Hans Raj Hans", "Malkit Singh", "Kuldeep Manak"],
  ['Which rapper is called a pioneer of Punjabi rap?', "Bohemia", "Badshah", "Raftaar", "Ikka"],
  ['Which Punjabi film starring Gippy Grewal became a 2012 blockbuster?', "Carry On Jatta", "Jatt & Juliet", "Angrej", "Qismat"],
  ['Which country is AP Dhillon based in?', "Canada", "United Kingdom", "Australia", "USA"],
  ['Sidhu Moose Wala took his name from his home village. What is it called?', "Moosa", "Mansa", "Moga", "Malout"],
  ['Who sang "Qismat" (2017), which also became a hit film?', "Ammy Virk", "Guru Randhawa", "Jassie Gill", "Harrdy Sandhu"],
  ['Who sang "Mann Bharrya"?', "B Praak", "Jaani", "Harrdy Sandhu", "Ammy Virk"],
  ['"Filhall", sung by B Praak, starred which Bollywood actor in its video?', "Akshay Kumar", "Shah Rukh Khan", "Salman Khan", "Ajay Devgn"],
  ['Which lyricist wrote "Filhall" and many B Praak hits?', "Jaani", "Bunty Bains", "Happy Raikoti", "Kaptaan"],
  ['Which sisters sang "Patakha Guddi" in "Highway"?', "Nooran Sisters", "Wadali Sisters", "Kaur Sisters", "Sandhu Sisters"],
  ['"Laung Laachi" (2018) was sung by...', "Mannat Noor", "Jasmine Sandlas", "Neha Kakkar", "Harshdeep Kaur"],
  ['Who sang "Illegal Weapon" with Garry Sandhu?', "Jasmine Sandlas", "Sunanda Sharma", "Neha Kakkar", "Asees Kaur"],
  ['"Lamberghini" (2018) was performed by...', "The Doorbeen ft. Ragini", "Guru Randhawa", "Badshah", "Harrdy Sandhu"],
  ['Which singer had hits with "Amplifier" and "Satisfya"?', "Imran Khan", "Bohemia", "Jay Sean", "Juggy D"],
  ['Who sang "Angreji Beat" with Yo Yo Honey Singh?', "Gippy Grewal", "Diljit Dosanjh", "Jazzy B", "Mika Singh"],
  ['Which single-stringed instrument is famous in Punjabi folk music?', "Tumbi", "Sitar", "Sarangi", "Ektara"],
  ['Which 2020 Diljit Dosanjh album includes "Born to Shine"?', "G.O.A.T.", "Moonchild Era", "Ghost", "Back to Basics"],
  ['Who teamed up with Diljit Dosanjh on "Hass Hass" (2023)?', "Sia", "Ed Sheeran", "Dua Lipa", "Rihanna"],
  ['Harrdy Sandhu played professional cricket before music. In which film did he play Madan Lal?', "83", "M.S. Dhoni", "Jersey", "Azhar"],
  ['Which Karan Aujla album was made with producer Ikky in 2023?', "Making Memories", "Moosetape", "Hidden Gems", "G.O.A.T."],
  ['Badshah and Yo Yo Honey Singh were once part of which group?', "Mafia Mundeer", "Desi Crew", "RDB", "Bombay Rockers"],
];

export const HARD: DesiRow[] = [
  ['What was Sidhu Moose Wala\'s real name?', "Shubhdeep Singh Sidhu", "Gurpreet Singh Sidhu", "Harjit Singh Sidhu", "Jaskaran Singh Sidhu"],
  ['What is Yo Yo Honey Singh\'s real name?', "Hirdesh Singh", "Harjit Singh", "Harpreet Singh", "Hardeep Singh"],
  ['What is Badshah\'s real name?', "Aditya Prateek Singh Sisodia", "Dilin Nair", "Vivek Singh", "Ankit Singh Patyal"],
  ['Which legendary singer is called the "Nightingale of Punjab"?', "Surinder Kaur", "Prakash Kaur", "Gurmeet Bawa", "Jaspinder Narula"],
  ['Kuldeep Manak was famous as the king of which kind of song?', "Kalis", "Ghazals", "Tappe", "Shabads"],
  ['Who sang the classic "Gur Naal Ishq Mitha"?', "Malkit Singh", "Gurdas Maan", "Daler Mehndi", "Channi Singh"],
  ['Lal Chand Yamla Jatt was famous for playing which instrument?', "Tumbi", "Dhol", "Algoza", "Harmonium"],
  ['Who sang the 2011 hit "Yaar Anmulle"?', "Sharry Mann", "Ammy Virk", "Gippy Grewal", "Jassie Gill"],
  ['Who sang "Mitran Di Chhatri"?', "Babbu Maan", "Gurdas Maan", "Jazzy B", "Hans Raj Hans"],
  ['Which Sufi singer from Punjab became a Member of Parliament in 2019?', "Hans Raj Hans", "Gurdas Maan", "Satinder Sartaaj", "Lakhwinder Wadali"],
  ['Satinder Sartaaj played Maharaja Duleep Singh in which film?', "The Black Prince", "Kesari", "Sajjan Singh Rangroot", "Chaar Sahibzaade"],
  ['Who sang "Sai" (2010)?', "Satinder Sartaaj", "Kanwar Grewal", "Lakhwinder Wadali", "Rabbi Shergill"],
  ['Rabbi Shergill\'s 2004 hit, built on a Sufi poem by Bulleh Shah, is...', "Bulla Ki Jaana", "Tere Bin", "Jugni", "Ajj Nachna"],
  ['Who sang "Gaal Ni Kadni" (2017)?', "Parmish Verma", "Ammy Virk", "Jassie Gill", "Guri"],
  ['Which Ammy Virk role was cricketer Balwinder Sandhu?', "83", "Qismat", "Angrej", "Sufna"],
  ['"Yaar Na Miley" in "Kick" was sung by Yo Yo Honey Singh and...', "Jasmine Sandlas", "Neha Kakkar", "Sunidhi Chauhan", "Asees Kaur"],
  ['Which documentary series is about AP Dhillon?', "AP Dhillon: First of a Kind", "Brown Munde", "Hidden Gems", "Two Hearts Never Break the Same"],
  ['The Punjabi folk instrument "chimta" looks like a pair of...', "Tongs", "Bells", "Sticks", "Spoons"],
  ['Which village did the Wadali Brothers, famous Sufi singers, come from?', "Guru Ki Wadali", "Wadala", "Nakodar", "Phillaur"],
];

// MessageCheck badges. The icons are the designer's own SVG files in /badges/.

export const BADGES = {
  brilliant: {
    label: "Brilliant", short: "W!!", color: "#26b8b0", weight: 100,
    meaning: "A rare move that changes the whole conversation. Calm, precise, hard to answer.",
    jokes: ["Queen sacrifice. They didn't see it coming.", "The engine stood up and clapped.", "Grandmasters will study this one."],
  },
  great: {
    label: "Great", short: "!", color: "#2a8af8", weight: 100,
    meaning: "A strong, hard-to-find move that's backed up.",
    jokes: ["Knight fork. Two points with one message.", "Hard to find, harder to answer.", "That's the move."],
  },
  best: {
    label: "Best", short: "★", color: "#44b236", weight: 100,
    meaning: "The best reply available at that moment.",
    jokes: ["The engine agrees with you, for once.", "Textbook.", "Couldn't have played it better."],
  },
  forced: {
    label: "Forced", short: "→", color: "#659838", weight: 90,
    meaning: "The only sensible reply. Anything else would have lost on the spot.",
    jokes: ["Only move. No choice, no shame.", "The engine saw exactly one option.", "Played it because you had to."],
  },
  good: {
    label: "Good", short: "✓", color: "#149c31", weight: 85,
    meaning: "Reasonable, on topic, does its job.",
    jokes: ["Solid. Pawn to E4 energy.", "Nothing fancy, nothing wrong.", "Steady hands."],
  },
  book: {
    label: "Book", short: "📖", color: "#b66d18", weight: 90,
    meaning: "A standard opening line everyone uses.",
    jokes: ["Straight from the opening book.", "Grandmasters have played this since 1850.", "Theory. Pure theory."],
  },
  inaccuracy: {
    label: "Inaccuracy", short: "?!", color: "#b8ab26", weight: 60,
    meaning: "Slightly off. Exaggerated, a bit off topic, or a weaker version of a good point.",
    jokes: ["Playable, but your coach is sighing.", "Close. Not quite.", "The engine raised an eyebrow."],
  },
  mistake: {
    label: "Mistake", short: "?", color: "#e57300", weight: 35,
    meaning: "A real error. Dodging the point, generalising, or weakening your own case.",
    jokes: ["You left a piece hanging.", "That one's going in the replay.", "Oof. Undo button, anyone?"],
  },
  blunder: {
    label: "Blunder", short: "L??", color: "#e01e1e", weight: 10,
    meaning: "A move that loses the argument by itself.",
    jokes: ["You moved your king into check. Voluntarily.", "Massive L.", "Hung the queen. In public."],
  },
  miss: {
    label: "Miss", short: "✕", color: "#b31111", weight: 40,
    meaning: "A good chance, missed. A moment to calm things down or land the point, not taken.",
    jokes: ["Mate in one was right there.", "The open goal said hi.", "Chance: spotted by everyone but you."],
  },
  tricky: {
    label: "Tricky", short: "?!", color: "#b236b0", weight: 75,
    meaning: "Bait. A loaded question or a trap set on purpose. Clever, but risky.",
    jokes: ["Poisoned pawn. Take it at your own risk.", "Trap card activated.", "Sneaky. Very sneaky."],
  },
  unclear: {
    label: "Possibly Unrelated Sacrifice", short: "!?", color: "#9b4058", weight: 50,
    meaning: "An odd move nobody saw coming. Could be brilliant, could be a blunder: way too odd to tell.",
    jokes: ["Either genius or a cry for help.", "The engine needs a minute.", "Sacrificed something. Unclear what. Unclear why.",
      "Stockfish has entered the chat. Stockfish has left the chat."],
  },
  illegal: {
    label: "Illegal Move", short: "#", color: "#8a8a8a", weight: 0,
    meaning: "Not a real move. An insult, dodging an obvious question, or ignoring the conversation entirely.",
    jokes: ["Rook A1 to D2. Rooks don't move like that, and neither do arguments.", "Bishop E1 to E4.", "Pawn moved backwards.", "Flipped the board.", "Knight to the moon."],
  },
};

export const BADGE_ORDER = ["brilliant", "great", "best", "forced", "good", "book", "inaccuracy", "mistake", "blunder", "miss", "tricky", "unclear", "illegal"];

export function badgeSVG(key, size = 24) {
  const b = BADGES[key];
  if (!b) return "";
  return `<img class="badge" src="badges/${key}.svg" width="${size}" height="${size}" alt="${b.label}" title="${b.label}" draggable="false">`;
}

export function randomJoke(key) {
  const j = BADGES[key]?.jokes ?? [];
  return j[Math.floor(Math.random() * j.length)] ?? "";
}

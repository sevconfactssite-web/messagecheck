// Turns pasted chat text into [{speaker, time, text}].
// Supports Discord copy-paste, WhatsApp exports and simple "Name: message" lines.

const DATE = String.raw`\d{1,4}(?:[/-]|\.\s?)\d{1,2}(?:[/-]|\.\s?)\d{1,4}\.?`; // 12/8/2026, 12.12.2026, 12. 12. 2026
const CLOCK = String.raw`\d{1,2}:\d{2}(?::\d{2})?\s*(?:[ap]\.?\s?m\.?)?`;
// A Discord header needs a date or "Today/Yesterday at", so "see you at 4:30" isn't mistaken for a name.
const STAMP = String.raw`(?:(?:today|yesterday)\s+at\s+${CLOCK}|${DATE},?\s+(?:at\s+)?${CLOCK}|${DATE})`;

// "Name 12/8/2026 4:14 PM" or "Name — Today at 4:14 PM"
const headerRe = new RegExp(String.raw`^(.{1,120}?)\s*[—–-]?\s*(${STAMP})\s*$`, "i");
// "Name — 7:10 PM" (time only): needs the long dash, so a message ending in "at 4:30" isn't a header.
const headerClockRe = new RegExp(String.raw`^(.{1,120}?)\s+[—–]\s+(${CLOCK})\s*$`, "i");
const stampOnlyRe = new RegExp(String.raw`^\s*[—–-]?\s*(${STAMP})\s*$`, "i");
// A line that is only a time, e.g. "22:27" or "— 7:10 PM" (used when Discord puts it on its own line)
const clockOnlyRe = new RegExp(String.raw`^\s*[—–-]?\s*(${CLOCK})\s*$`, "i");
// Small lines Discord puts between the name and the time: tags like "ENGINE", "BOT", "[GQ]", a lone dash
const tagLineRe = /^(?:[—–-]|\[?[\p{Lu}\p{N}]{1,8}\]?|bot|app|role icon.*)$/u;

// Discord sometimes copies a whole conversation as ONE line:
//   "SevconFacts [GQ],  — 12/8/2026 9:50 PM I like pizza ibestlpsc — 12/8/2026 9:50 PM i like messi"
// A reply adds the replied-to person's tag in front of the name: "[RVLS], SevconFacts [GQ],  — …"
const TAG = String.raw`\[[^\]\n]{1,16}\]`;
const inlineHeaderRe = new RegExp(
  String.raw`(?:${TAG},\s*)?(\S+(?:\s${TAG})?),?\s*[—–]\s*(${STAMP}|${CLOCK})(?![\p{L}\p{N}:])`, "giu");

function splitInlineHeaders(text) {
  // "ˣᵛmio [DEX], Role icon, [RSL] Community — 7:10 PM" → "ˣᵛmio [DEX] — 7:10 PM"
  text = text.replace(/,\s*role icon,[^—–\n]*?(?=\s*[—–]\s*(?:\d|today|yesterday))/giu, "");
  return text.split("\n").map((line) => {
    const found = [...line.matchAll(inlineHeaderRe)];
    if (!found.length) return line;
    const last = found[found.length - 1];
    const after = line.slice(last.index + last[0].length).trim();
    // A normal header line on its own ("Sevcon GQ — 7:12 PM"): leave it, so names with spaces survive.
    if (found.length === 1 && !after) return line;
    return line.replace(inlineHeaderRe, (_m, name, stamp) => `\n${name} — ${stamp}\n`);
  }).join("\n");
}

function matchHeader(line) {
  const h = line.match(headerRe) ?? line.match(headerClockRe);
  return h ? { name: cleanName(h[1]), time: h[2] } : null;
}

// "ˣᵛmio [DEX], Role icon, [RSL] Community" → "ˣᵛmio [DEX]"
function cleanName(raw) {
  return raw
    .replace(/[—–-]\s*$/, "")
    .replace(/,\s*role icon\b.*$/i, "")
    .split(/,\s+/)[0]
    .replace(/[,\s]+$/, "") // "Zlvok [ٴٴٴ]," → "Zlvok [ٴٴٴ]"
    .trim();
}
const continuationRe = new RegExp(String.raw`^\[(${CLOCK})\]\s*(.*)$`, "i");
const whatsappRe = new RegExp(String.raw`^\[?(${DATE}),?\s+(${CLOCK})\]?\s*[-–—]?\s*([^:]{1,40}):\s(.+)$`, "i");
const colonRe = /^([^:\s][^:]{0,30}):\s+(.+)$/;

// WhatsApp "copy message": [11:44, 12. 12. 2026] Name: message
const whatsappCopyRe = new RegExp(String.raw`^\[(${CLOCK}),\s*(${DATE})\]\s*([^:]{1,40}):\s?(.*)$`, "i");
const NOISE = /^(\(edited\)|click to see attachment|image|sticker|gif|<media omitted>|this message was deleted)$/i;

function cleanText(t) {
  return t.replace(/\s*\(edited\)\s*$/i, "").trim();
}

export function parseChat(input) {
  let lines = splitInlineHeaders(input.replace(/\r/g, "")).split("\n").map((l) => l.trim())
    // Discord reply leftovers: a line that is only "[GQ]," or "[GQ], [RVLS],"
    .filter((l) => l && !/^(?:\[[^\]\n]{1,16}\],\s*)+$/u.test(l));

  // Discord sometimes puts the name, tags and timestamp on separate lines:
  //   "MessageCheck" / "ENGINE" / "22:27"  →  "MessageCheck — 22:27"
  const isStampLine = (l) => stampOnlyRe.test(l) || clockOnlyRe.test(l);
  const joined = [];
  for (let i = 0; i < lines.length; i++) {
    let j = i + 1;
    while (j < lines.length && j <= i + 3 && tagLineRe.test(lines[j]) && !isStampLine(lines[j])) j++;
    if (j < lines.length && isStampLine(lines[j]) && !isStampLine(lines[i]) && !matchHeader(lines[i])) {
      joined.push(`${lines[i]} — ${lines[j].replace(/^[—–-]\s*/, "")}`);
      i = j;
    } else {
      joined.push(lines[i]);
    }
  }
  lines = joined;

  const out = [];
  const push = (speaker, time, text) => {
    const t = cleanText(text);
    if (t && !NOISE.test(t)) out.push({ speaker: speaker.trim(), time: time || "", text: t });
  };

  // 1. Discord
  if (lines.some((l) => matchHeader(l))) {
    let speaker = null, time = "";
    for (const line of lines) {
      const h = matchHeader(line);
      if (h) { speaker = h.name; time = h.time; continue; }
      if (!speaker) continue;
      const c = line.match(continuationRe);
      if (c) push(speaker, c[1], c[2]);
      else push(speaker, time, line);
    }
    return { format: "Discord", messages: out };
  }

  // 2. WhatsApp export
  if (lines.some((l) => whatsappRe.test(l) || whatsappCopyRe.test(l))) {
    for (const line of lines) {
      const w = line.match(whatsappRe);
      const c = !w && line.match(whatsappCopyRe);
      if (w) push(w[3], `${w[1]} ${w[2]}`, w[4]);
      else if (c) push(c[3], `${c[2]} ${c[1]}`, c[4]);
      else if (out.length) out[out.length - 1].text += "\n" + line;
    }
    return { format: "WhatsApp", messages: out };
  }

  // 3. "Name: message"
  if (lines.filter((l) => colonRe.test(l)).length >= 2) {
    for (const line of lines) {
      const c = line.match(colonRe);
      if (c) push(c[1], "", c[2]);
      else if (out.length) out[out.length - 1].text += "\n" + line;
    }
    return { format: "Name: message", messages: out };
  }

  return { format: null, messages: [] };
}

export function speakersOf(messages) {
  const seen = [];
  for (const m of messages) if (!seen.includes(m.speaker)) seen.push(m.speaker);
  return seen;
}

function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

// Replace real names with aliases ("You", "Them", "Player 2"...) in speakers AND message text.
// `alias` maps every real name, including people filtered out, to its replacement.
export function anonymize(messages, alias) {

  const swaps = [];
  for (const [name, a] of alias) {
    swaps.push([name, a]);
    const first = name.split(/\s+/)[0];
    if (first.length >= 3 && first !== name) swaps.push([first, a]);
  }
  swaps.sort((x, y) => y[0].length - x[0].length);

  return messages.map((m) => {
    let text = m.text;
    for (const [name, a] of swaps) {
      text = text.replace(new RegExp(`@?(?<![\\p{L}\\p{N}])${escapeRe(name)}(?![\\p{L}\\p{N}])`, "giu"), a);
    }
    return { ...m, speaker: alias.get(m.speaker) ?? m.speaker, text };
  });
}

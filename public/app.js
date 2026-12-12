import { BADGES, BADGE_ORDER, badgeSVG, randomJoke } from "./badges.js";
import { parseChat, speakersOf, anonymize } from "./parser.js";
import { mountBoard, idle as boardIdle, playReview, showMove } from "./board.js";

const MAX_MESSAGES = 150;        // must match the server limits in review.mts
const MAX_MESSAGE_CHARS = 1000;
const MAX_TOTAL_CHARS = 19000;   // a little under the server's 20,000 to leave room for names
// The AI runs on a Cloudflare Worker, which keeps the Gemini key secret.
const REVIEW_URL = "https://messagecheck-ai.sevcon-facts.workers.dev";
const COLORS = ["#5b8def", "#e0719e", "#f0a04b", "#9b7bea", "#4fc1c9", "#d9c94a"];

const $ = (id) => document.getElementById(id);
const log = $("log");
const input = $("input");

// The board highlights the message whose move is on it.
let msgNodes = [];
mountBoard($("board"), (i) => msgNodes.forEach((n, k) => n.classList.toggle("current", k === i)));

// ---------- helpers ----------
function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") n.className = v;
    else if (k === "html") n.innerHTML = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) n.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null) n.append(kid);
  return n;
}

function nowTime() {
  return new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function scrollDown() { log.scrollTop = log.scrollHeight; }

function botMsg(...content) {
  const node = el("div", { class: "msg bot" },
    el("div", { class: "avatar" }, "MC"),
    el("div", {},
      el("div", { class: "meta" },
        el("span", { class: "name" }, "MessageCheck"),
        el("span", { class: "tag" }, "ENGINE"),
        el("span", { class: "time" }, nowTime())),
      el("div", { class: "body" }, ...content)));
  log.append(node);
  scrollDown();
  return node;
}

const P = (...c) => el("p", {}, ...c);

// ---------- sidebar legend ----------
for (const key of BADGE_ORDER) {
  const b = BADGES[key];
  const li = el("li", { title: b.meaning });
  li.innerHTML = badgeSVG(key, 22);
  li.append(el("span", {}, b.label));
  $("legend").append(li);
}

// ---------- state ----------
let state = null;

function reset() {
  state = { parsed: [], players: new Set(), you: null, hideNames: true, consent: false };
  log.innerHTML = "";
  $("sum-stats").hidden = true;
  $("summary").classList.add("idle");
  msgNodes = [];
  boardIdle();
  $("chat-title").textContent = "new-review";
  $("chat-topic").textContent = "Paste a chat, pick who you are, get your moves rated.";
  botMsg(
    P("Welcome to MessageCheck. I review chats like a chess game: every message is a move."),
    P("Copy a chat (in Discord: select the messages, then Ctrl+C) and paste it below. ",
      "You can also paste a WhatsApp export or lines like ", el("code", {}, "Name: message"), "."),
    P("Want to see it first? Press ♞ on the left for a sample game."));
  input.value = "";
  autoGrow();
}

// ---------- step 1: paste ----------
$("composer").addEventListener("submit", (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  handlePaste(text);
});

input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    $("composer").requestSubmit();
  }
});
input.addEventListener("input", autoGrow);
function autoGrow() {
  input.style.height = "auto";
  input.style.height = Math.min(input.scrollHeight, 200) + "px";
}

function handlePaste(text) {
  const { format, messages } = parseChat(text);
  const found = format ? speakersOf(messages) : [];
  if (found.length === 1) {
    botMsg(
      P(el("span", { class: "err" }, `I only found messages from one person: ${found[0]}.`)),
      P("An argument needs at least 2 people. Copy a bit more of the chat so the other side's replies are included."));
    return;
  }
  if (found.length < 2 || messages.length < 2) {
    // Few lines but lots of text: someone pasted an essay or article, not a chat.
    const lineCount = text.split("\n").filter((l) => l.trim()).length;
    const essay = text.length > 600 && lineCount <= 8;
    botMsg(
      P(el("span", { class: "err" }, essay
        ? "That looks like one long piece of writing, not a conversation."
        : "I couldn't tell who said what.")),
      essay
        ? P("MessageCheck rates replies between at least 2 people. Paste the chat it came from, with the names, instead.")
        : P("Copy the messages from Discord together with the names and times, or write the chat as lines like ",
            el("code", {}, "Alex: hey"), "."));
    return;
  }

  const notes = [];
  // Very long single messages (an essay posted in chat) are shortened so the review stays fair and fast.
  let cut = 0;
  let msgs = messages.map((m) => {
    if (m.text.length <= MAX_MESSAGE_CHARS) return m;
    cut++;
    return { ...m, text: m.text.slice(0, MAX_MESSAGE_CHARS - 1).trimEnd() + "…" };
  });
  if (cut) notes.push(`${cut} very long message${cut > 1 ? "s were" : " was"} shortened to ${MAX_MESSAGE_CHARS.toLocaleString()} characters.`);

  // Keep the most recent part of the chat that fits the limits.
  let total = 0, keep = 0;
  for (let i = msgs.length - 1; i >= 0 && keep < MAX_MESSAGES; i--) {
    total += msgs[i].text.length + msgs[i].speaker.length;
    if (total > MAX_TOTAL_CHARS) break;
    keep++;
  }
  if (keep < msgs.length) {
    notes.push(`That's a long game, so I'll review the last ${keep} of ${msgs.length} messages.`);
    msgs = msgs.slice(-keep);
  }
  const trimmedNote = notes.length ? P(el("span", { class: "notice" }, notes.join(" "))) : null;
  state.parsed = msgs;
  state.players = new Set();
  state.you = null;
  input.value = "";
  autoGrow();
  showSetup(format, trimmedNote);
}

// ---------- step 2: who's in the argument + who are you + consent ----------
function showSetup(format, trimmedNote) {
  const speakers = speakersOf(state.parsed);
  const count = new Map();
  for (const m of state.parsed) count.set(m.speaker, (count.get(m.speaker) ?? 0) + 1);

  const go = el("button", { class: "go", type: "button", disabled: true }, "Start review");
  const status = el("span", { class: "time" });
  const youRow = el("div", { class: "picker" });

  const refresh = () => {
    if (state.you && !state.players.has(state.you)) state.you = null;
    renderYouRow();
    const n = state.parsed.filter((m) => state.players.has(m.speaker)).length;
    status.textContent = state.players.size
      ? `${state.players.size} players, ${n} messages in the review.`
      : "Pick at least 2 people.";
    go.disabled = !(state.players.size >= 2 && n >= 2 && state.consent);
  };

  // Row 1: who is actually in the argument
  const playerPicks = speakers.map((s) => {
    const b = el("button", { class: "pick", type: "button", "aria-pressed": "false" },
      s, el("span", { class: "count" }, String(count.get(s))));
    b.addEventListener("click", () => {
      if (state.players.has(s)) state.players.delete(s); else state.players.add(s);
      b.setAttribute("aria-pressed", String(state.players.has(s)));
      refresh();
    });
    return b;
  });

  // Row 2: which of them is you (optional)
  function renderYouRow() {
    youRow.innerHTML = "";
    const options = [null, ...speakers.filter((s) => state.players.has(s))];
    for (const s of options) {
      const b = el("button", { class: "pick", type: "button", "aria-pressed": String(state.you === s) },
        s ?? "None, I'm just watching");
      b.addEventListener("click", () => { state.you = s; refresh(); });
      youRow.append(b);
    }
  }

  const hide = el("input", { type: "checkbox", checked: true });
  hide.addEventListener("change", () => { state.hideNames = hide.checked; });
  const consent = el("input", { type: "checkbox" });
  consent.addEventListener("change", () => { state.consent = consent.checked; refresh(); });

  go.addEventListener("click", () => {
    go.disabled = true;
    for (const b of [...playerPicks, ...youRow.querySelectorAll("button")]) b.disabled = true;
    hide.disabled = consent.disabled = true;
    runReview();
  });

  botMsg(
    P(`Found ${state.parsed.length} messages from ${speakers.length} people (${format} format).`),
    P(el("b", {}, "1. Who's in the argument?"), " ",
      el("span", { class: "time" }, "Tap the people arguing. Everyone else's messages are left out.")),
    el("div", { class: "picker" }, playerPicks),
    P(el("b", {}, "2. Which one is you?"), " ", el("span", { class: "time" }, "Optional.")),
    youRow,
    trimmedNote,
    el("label", { class: "opt" }, hide,
      el("span", {}, el("b", {}, "Hide names"), ": replace names with \"You\", \"Them\" or \"Player 1, 2…\" before anything is sent.")),
    el("label", { class: "opt" }, consent,
      el("span", {}, "I understand: this chat is sent to ", el("b", {}, "Google Gemini"),
        " for analysis and may be used to improve their AI. I won't upload anything sensitive, and I'm allowed to share this chat.")),
    el("div", {}, go, " ", status));
  refresh();
}

// Decide display names and which player is "side A" (white on the eval bar).
function buildSides() {
  const speakers = speakersOf(state.parsed);
  const players = speakers.filter((s) => state.players.has(s));
  const sideA = state.you ?? players[0];
  const alias = new Map();
  if (state.you) {
    const others = players.filter((s) => s !== state.you);
    alias.set(state.you, "You");
    others.forEach((s, k) => alias.set(s, others.length === 1 ? "Them" : `Player ${k + 2}`));
  } else {
    players.forEach((s, k) => alias.set(s, `Player ${k + 1}`));
  }
  // People filtered out can still be mentioned by name in messages: hide those too.
  for (const s of speakers) if (!alias.has(s)) alias.set(s, "someone");

  // Labels are only shown on this device, so they use the real names.
  const others = players.filter((s) => s !== sideA);
  return {
    alias, sideA,
    labels: {
      a: state.you ? "You" : sideA,
      b: others.length === 1 ? others[0] : "the others",
      aIsYou: !!state.you,
    },
  };
}

// The AI only ever saw "Player 2", "Them"…: put the real names back for display (on this device only).
function unmasker(alias) {
  const realOf = new Map();
  for (const [real, a] of alias) if (a !== "someone" && a !== "You") realOf.set(a, real);
  return (s) => String(s ?? "").replace(/\bPlayer \d+\b|\bThem\b/g, (t) => realOf.get(t) ?? t);
}

// ---------- step 3: review ----------
async function runReview() {
  const { alias, sideA, labels } = buildSides();
  const kept = state.parsed.filter((m) => state.players.has(m.speaker));
  const isA = kept.map((m) => m.speaker === sideA);
  const shown = state.hideNames ? anonymize(kept, alias) : kept;
  const payload = shown.map((m) => ({ speaker: m.speaker, text: m.text }));

  const thinking = botMsg(el("span", { class: "typing" }, "The engine is thinking"));
  try {
    const res = await fetch(REVIEW_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: payload }),
    });
    let data = null;
    try { data = await res.json(); } catch { /* not JSON */ }
    thinking.remove();
    if (!res.ok || !data) {
      const fallback = res.status === 502 || res.status === 504
        ? "The review took too long and the server gave up. Try again, or pick fewer messages."
        : `Something went wrong (${res.status}).`;
      botMsg(P(el("span", { class: "err" }, data?.error ?? fallback)),
        P("You can paste the chat again to retry."));
      return;
    }
    // Show real names and the original text; the AI's comments get real names back too.
    const unmask = state.hideNames ? unmasker(alias) : (s) => s;
    const display = kept.map((m) => (m.speaker === state.you ? { ...m, speaker: `${m.speaker} (you)` } : m));
    renderReview(display, isA, {
      ...data,
      title: unmask(data.title),
      verdict: unmask(data.verdict),
      moves: (data.moves ?? []).map((mv) => ({ ...mv, reason: unmask(mv.reason) })),
    }, labels);
  } catch {
    thinking.remove();
    botMsg(P(el("span", { class: "err" }, "Couldn't reach the review server. Check your connection and try again.")));
  }
}

function renderReview(messages, isA, result, labels) {
  const speakers = speakersOf(messages);
  const color = new Map();
  speakers.forEach((s, k) => color.set(s, COLORS[k % COLORS.length]));

  $("chat-title").textContent = "review";
  $("chat-topic").textContent = result.title || "Game review";

  msgNodes = [];
  messages.forEach((m, i) => {
    const move = result.moves?.[i] ?? { badge: null, reason: "" };
    const b = BADGES[move.badge];
    const b2 = b ? BADGES[move.also] : null; // optional second badge, always shown after the best fit
    const avatar = el("div", { class: "avatar", style: `background:${color.get(m.speaker)}`,
      "data-speaker": m.speaker, title: `Drop an image here to set ${m.speaker}'s picture` },
      el("span", { class: "initial" }, (m.speaker.match(/[\p{L}\p{N}]/u)?.[0] ?? "?").toUpperCase()));
    applyPfp(avatar, m.speaker);
    if (b) avatar.insertAdjacentHTML("beforeend", badgeSVG(move.badge, 22));

    const meta = el("div", { class: "meta" },
      el("span", { class: "name", style: `color:${color.get(m.speaker)}` }, m.speaker),
      m.time ? el("span", { class: "time" }, m.time) : null,
      b ? el("span", { class: "chip", style: `background:${b.color}33;color:${lighten(b.color)}` }, b.label) : null,
      b && b2 ? el("span", { class: "chip chip2", style: `background:${b2.color}22;color:${lighten(b2.color)}` },
        el("span", { class: "chip-icon", html: badgeSVG(move.also, 14) }), b2.label) : null);

    // The AI's reason is always visible; the joke and the badge meaning open on click.
    const reason = b && move.reason ? el("p", { class: "reason" }, move.reason) : null;
    const detail = b ? el("div", { class: "detail" },
      el("p", { class: "joke" }, randomJoke(move.badge)),
      el("p", { class: "meaning" }, `${b.label}: ${b.meaning}`),
      b2 ? el("p", { class: "meaning" }, `Also ${b2.label}: ${b2.meaning}`) : null) : null;

    const node = el("div", { class: "msg" + (b ? " rated" : ""), style: b ? `border-left-color:${b.color}` : "" },
      avatar,
      el("div", {}, meta, el("div", { class: "body" }, m.text), reason, detail));
    node.addEventListener("click", () => { if (b) node.classList.toggle("open"); showMove(i); });
    msgNodes.push(node);
    log.append(node);
  });

  playReview(messages.map((_, i) => result.moves?.[i]?.badge ?? null), isA);

  const stats = computeStats(messages, isA, result.moves ?? []);
  renderSummary(result, stats, speakers, color, labels);

  botMsg(
    P(el("b", {}, result.title || "Game over")),
    result.verdict ? P(result.verdict) : null,
    P(...stats.accuracy.map((a, k) => [k ? " · " : "", `${a.name}: ${a.value}% accuracy`]).flat()),
    P(el("span", { class: "time" }, "Tap any message for a joke and what its badge means. Drag an image onto a message to give that person a picture. Press ＋ for a new review.")));
}

function lighten(hex) {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c) => Math.round(c + (255 - c) * 0.45);
  const r = mix(n >> 16), g = mix((n >> 8) & 255), b = mix(n & 255);
  return `rgb(${r},${g},${b})`;
}

// ---------- stats ----------
function computeStats(messages, isA, moves) {
  const per = new Map();
  let ev = 0;
  const evals = [0];
  messages.forEach((m, i) => {
    const b = BADGES[moves[i]?.badge];
    if (!b) { evals.push(ev); return; }
    if (!per.has(m.speaker)) per.set(m.speaker, { sum: 0, n: 0, counts: {} });
    const p = per.get(m.speaker);
    p.sum += b.weight; p.n++;
    p.counts[moves[i].badge] = (p.counts[moves[i].badge] ?? 0) + 1;
    ev += ((b.weight - 60) / 40) * (isA[i] ? 1 : -1);
    ev = Math.max(-10, Math.min(10, ev));
    evals.push(ev);
  });
  const accuracy = [...per].map(([name, p]) => ({ name, value: Math.round(p.sum / p.n), counts: p.counts }));
  return { accuracy, evals, final: ev };
}

function renderSummary(result, stats, speakers, color, labels) {
  $("sum-stats").hidden = false;
  $("summary").classList.remove("idle");
  $("sum-title").textContent = result.title || "Game review";
  $("verdict").textContent = result.verdict || "";

  // eval bar (white = side A: you, or the first player picked)
  const pct = 50 + stats.final * 5;
  $("evalfill").style.width = pct + "%";
  const lead = stats.final > 0.25 ? `${labels.aIsYou ? "You're" : labels.a + " is"} ahead`
    : stats.final < -0.25 ? `${labels.b === "the others" ? "The others are" : labels.b === "Them" ? "They're" : labels.b + " is"} ahead` : "Even";
  $("evaltext").textContent = `${stats.final > 0 ? "+" : ""}${stats.final.toFixed(1)} · ${lead}`;

  // graph
  const g = $("graph");
  const n = stats.evals.length - 1 || 1;
  const pts = stats.evals.map((v, k) => [(k / n) * 300, 45 - v * 4]);
  const line = pts.map((p) => p.join(",")).join(" ");
  g.innerHTML = `
    <polygon points="0,45 ${line} 300,45" fill="#f1f1f1" opacity=".18"/>
    <line x1="0" y1="45" x2="300" y2="45" stroke="#6b7280" stroke-dasharray="3 3"/>
    <polyline points="${line}" fill="none" stroke="#f1f1f1" stroke-width="2" vector-effect="non-scaling-stroke"/>`;

  // accuracy cards
  const acc = $("acc");
  acc.innerHTML = "";
  for (const a of stats.accuracy) {
    acc.append(el("div", { class: "acc-card" },
      el("div", { class: "acc-name", style: `color:${color.get(a.name)}` }, a.name),
      el("div", { class: "acc-num" }, `${a.value}%`)));
  }

  // badge counts table (first two players)
  const shownPlayers = stats.accuracy.slice(0, 2);
  const counts = $("counts");
  counts.innerHTML = "";
  counts.append(el("span", { class: "h" }, "Moves"),
    ...shownPlayers.map((p) => el("span", { class: "h c", style: `color:${color.get(p.name)}` }, p.name.slice(0, 8))));
  if (shownPlayers.length === 1) counts.append(el("span"));
  for (const key of BADGE_ORDER) {
    if (!shownPlayers.some((p) => p.counts[key])) continue;
    const lbl = el("span", { class: "lbl" });
    lbl.innerHTML = badgeSVG(key, 18);
    lbl.append(BADGES[key].label);
    counts.append(lbl, ...shownPlayers.map((p) => el("span", { class: "c" }, String(p.counts[key] ?? 0))));
    if (shownPlayers.length === 1) counts.append(el("span"));
  }
}

// ---------- sample game (no AI needed) ----------
const SAMPLE = [
  ["Alex", "hey can we talk about yesterday", "book", "The oldest opening in the book. Respect."],
  ["Sam", "about what", "good", "Neutral, safe, slightly suspicious."],
  ["Alex", "you said you'd call and you didn't", "best", "Specific, calm, no extra drama. Engine approved."],
  ["Sam", "i was busy", "inaccuracy", "Technically an answer. Barely."],
  ["Alex", "busy for 6 hours?", "great", "Short, sharp, and backed by evidence. Knight fork."],
  ["Sam", "you ALWAYS do this", "mistake", "The word ALWAYS just hung a piece."],
  ["Alex", "do what exactly?", "tricky", "Innocent question, loaded with poison."],
  ["Sam", "whatever, you're so dramatic", "illegal", "Insult instead of an answer. The arbiter is not impressed."],
  ["Alex", "ok", "miss", "The win was right there and you played 'ok'."],
  ["Sam", "ok fine, i should have texted. sorry", "brilliant", "Sacrificing pride to save the game. Grandmaster stuff."],
  ["Alex", "see, was that so hard", "blunder", "They apologised and you spiked the ball. Massive L."],
  ["Sam", "and we're back", "good", "Fair observation, honestly."],
];

function runSample() {
  reset();
  log.innerHTML = "";
  botMsg(P("Sample game: two players, one missed phone call. This one is pre-rated, no AI involved."));
  const parsed = SAMPLE.map(([speaker, text], i) => ({ speaker, text, time: `Today at 6:${String(10 + i).padStart(2, "0")} PM` }));
  const shown = anonymize(parsed, new Map([["Alex", "You"], ["Sam", "Them"]]));
  renderReview(shown, parsed.map((m) => m.speaker === "Alex"), {
    title: "The Missed Call Gambit",
    verdict: "A messy middlegame. Them found a brilliant apology, then You blundered it straight back. Draw by mutual stubbornness.",
    moves: SAMPLE.map(([, , badge, reason], i) => ({ i, badge, reason })),
  }, { a: "You", b: "Them", aIsYou: true });
}

// ---- profile pictures: drop an image on someone's message to use it as their picture ----
// Pictures stay in this browser (saved locally); they are never sent to the AI.
const PFP_KEY = "messagecheck-pfps";
const pfps = new Map(Object.entries(JSON.parse(localStorage.getItem(PFP_KEY) || "{}")));

function applyPfp(avatar, speaker) {
  const url = pfps.get(speaker);
  avatar.classList.toggle("has-pfp", !!url);
  avatar.style.backgroundImage = url ? `url("${url}")` : "";
}

function shrinkImage(file, size = 128) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = size;
      const s = Math.min(img.width, img.height); // crop to a centred square
      c.getContext("2d").drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => reject(new Error("Not an image"));
    img.src = URL.createObjectURL(file);
  });
}

function dropSpeaker(e) {
  const msg = e.target.closest?.(".msg");
  return msg?.querySelector(".avatar[data-speaker]")?.dataset.speaker ?? null;
}

let dropHover = null;
function setDropHover(msg) {
  if (dropHover === msg) return;
  dropHover?.classList.remove("pfp-drop");
  dropHover = msg;
  dropHover?.classList.add("pfp-drop");
}

document.addEventListener("dragover", (e) => {
  if (![...(e.dataTransfer?.types ?? [])].includes("Files")) return;
  e.preventDefault(); // otherwise the browser opens the image and leaves the site
  const speaker = dropSpeaker(e);
  e.dataTransfer.dropEffect = speaker ? "copy" : "none";
  setDropHover(speaker ? e.target.closest(".msg") : null);
});
document.addEventListener("dragleave", (e) => { if (!e.relatedTarget) setDropHover(null); });
document.addEventListener("drop", async (e) => {
  if (![...(e.dataTransfer?.types ?? [])].includes("Files")) return;
  e.preventDefault();
  setDropHover(null);
  const speaker = dropSpeaker(e);
  const file = [...e.dataTransfer.files].find((f) => f.type.startsWith("image/"));
  if (!speaker || !file) return;
  try {
    pfps.set(speaker, await shrinkImage(file));
    try { localStorage.setItem(PFP_KEY, JSON.stringify(Object.fromEntries(pfps))); } catch { /* storage full: keep for this visit */ }
    for (const a of document.querySelectorAll(".avatar[data-speaker]")) if (a.dataset.speaker === speaker) applyPfp(a, speaker);
  } catch { /* not a readable image */ }
});

$("btn-new").addEventListener("click", reset);
$("btn-sample").addEventListener("click", runSample);

reset();

// The verdict report as a print-ready web page. The room's PDF library cannot lay out Hebrew,
// so a right-to-left council's PDF is this page, printed by the Chrome on this computer
// (lib/print.mjs). Same content and branding as the English PDF (public/pdf.js): white page,
// Montserrat for Latin, Rubik for Hebrew, AIS Dark Blue type, AIS Blue as the accent only.

import { isRtl, langOf, labelHe, VOTE_HE } from "../public/i18n.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clean = (t) => String(t ?? "").replace(/\s*\((?:S\d+|source[^)]*)[^)]*\)/gi, "").replace(/\*\*/g, "").replace(/[—–]/g, ", ").replace(/\s+/g, " ").trim();

const T = {
  en: {
    report: "Verdict report", decision: "The decision", full: "Full council", quick: "Quick council", advisors: "advisors", rounds: "rounds",
    call: "The council's call", confidence: "Confidence", endorse: "endorse", amend: "amend", dissent: "dissent",
    scores: "Scores", recommended: "Recommended", scoreNote: "Each advisor scores every option from 1 to 10, weighted by how much their area matters to this decision.",
    why: "Why the council landed here", table: "How each advisor scored it", advisor: "Advisor", weight: "Weight", vote: "Vote",
    watch: "Watch out", right: "For this to be right:", next: "What to do next", cheapest: "Cheapest test", kill: "Kill it if", fights: "Where they fought",
    disclaimer: "Simulated advisors built from each person's public work. They are not the people and do not speak for them.",
  },
  he: {
    report: "דוח פסק דין", decision: "ההחלטה", full: "מועצה מלאה", quick: "מועצה מהירה", advisors: "יועצים", rounds: "סבבים",
    call: "ההכרעה של המועצה", confidence: "ביטחון", endorse: "בעד", amend: "בעד עם תיקון", dissent: "נגד",
    scores: "הציונים", recommended: "מומלץ", scoreNote: "כל יועץ נותן לכל אפשרות ציון מ-1 עד 10, משוקלל לפי כמה התחום שלו חשוב להחלטה הזאת.",
    why: "למה המועצה נחתה כאן", table: "איך כל יועץ דירג", advisor: "יועץ", weight: "משקל", vote: "הצבעה",
    watch: "דעת המיעוט", right: "כדי שזה יהיה נכון:", next: "מה עושים עכשיו", cheapest: "המבחן הזול ביותר", kill: "עוצרים אם", fights: "איפה התווכחו",
    disclaimer: "יועצים מדומים שנבנו מהעבודה הפומבית של כל אחד. הם לא האנשים עצמם ולא מדברים בשמם.",
  },
};

const LABEL_COLOR = (l) => (/DON'T/.test(l) ? "#ff5a4f" : /RESHAPE|WAIT/.test(l) ? "#ff9025" : "#3fcf8e");

/** The report page for a saved or live session ({ id, title, events }) and the roster (array of seats). */
export function reportHtml(session, roster = []) {
  const setup = session.events.find((e) => e.type === "setup") || {};
  const ev = [...session.events].reverse().find((e) => e.type === "verdict");
  if (!ev) return null;
  const v = ev.verdict;
  const lang = langOf(setup.title || session.title);
  const t = T[lang];
  const rtl = lang === "he";
  // a block of text takes its own direction, so an English quote in a Hebrew report reads left to right
  const d = (text) => (isRtl(text) === rtl ? "" : ` dir="${rtl ? "ltr" : "rtl"}"`);

  const byKey = Object.fromEntries(roster.map((s) => [s.key, s]));
  const seatOf = (x) => {
    const s = String(x || "").toLowerCase().trim();
    return roster.find((r) => r.key === s.replace(/\s+/g, "") || r.short.toLowerCase() === s || r.name.toLowerCase() === s || s.includes(r.name.split(" ").pop().toLowerCase()));
  };
  const who = (x) => seatOf(x)?.name || x || "";
  const seats = ev.seats || [];
  const options = setup.options || [];
  const label = String(v.label || "").toUpperCase();
  const m = String(session.id || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  const date = m ? (rtl ? `${Number(m[3])}.${Number(m[2])}.${m[1]}` : new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })) : "";
  const voteWord = (x) => { const k = String(x || "endorse").toLowerCase(); return rtl ? VOTE_HE[k] || k : k.replace(/^./, (c) => c.toUpperCase()); };

  const bullet = (head, body) => `<li><span class="b"><bdi>${esc(clean(head))}</bdi>${/[?!.:]$/.test(clean(head)) ? "" : ":"}</span> <span${d(body)}>${esc(clean(body))}</span></li>`;
  const votes = v.votes ? ` · ${v.votes.endorse || 0} ${t.endorse}, ${v.votes.amend || 0} ${t.amend}, ${v.votes.dissent || 0} ${t.dissent}` : "";
  const n = seats.length || (setup.seats || []).length;

  const scoreRows = options.map((o) => {
    const sc = v.scores?.[o.id]?.score;
    const best = o.id === v.recommended;
    return `<div class="opt${best ? " best" : ""}"><div class="id">${esc(o.id)}</div><div class="lab"${d(o.label)}>${esc(clean(o.label))}${best ? `<span class="rec">${t.recommended}</span>` : ""}</div><div class="bar"><i style="width:${typeof sc === "number" ? sc * 10 : 0}%"></i></div><div class="sc">${typeof sc === "number" ? sc : "-"}</div></div>`;
  }).join("");

  const table = seats.length ? `
    <h2>${t.table}</h2>
    <table><thead><tr><th>${t.advisor}</th><th class="c">${t.weight}</th>${options.map((o) => `<th class="c">${esc(o.id)}</th>`).join("")}${v.votes ? `<th>${t.vote}</th>` : ""}</tr></thead><tbody>
    ${seats.map((s) => `<tr><td class="who"><bdi>${esc(byKey[s.key]?.name || s.key)}</bdi></td><td class="c">${s.weight ?? "-"}</td>${options.map((o) => `<td class="c n">${s.optionScores?.[o.id] ?? "-"}</td>`).join("")}${v.votes ? `<td>${esc(voteWord(s.stance))}</td>` : ""}</tr>`).join("")}
    </tbody></table>` : "";

  const steps = [
    ...(v.next_steps || []).slice(0, 3).map((s) => bullet(s.when, s.action)),
    v.cheapest_test ? bullet(t.cheapest, v.cheapest_test) : "",
    v.kill_criteria ? bullet(t.kill, v.kill_criteria) : "",
  ].join("");

  return `<!DOCTYPE html>
<html lang="${lang}" dir="${rtl ? "rtl" : "ltr"}">
<head>
<meta charset="utf-8">
<title>Roast Room · ${esc(setup.title || session.title || "")}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Rubik:wght@400;500;700&display=swap" rel="stylesheet">
<style>
  @font-face { font-family: "Montserrat"; font-weight: 400; src: url("/brand/fonts/Montserrat-Regular.ttf"); }
  @font-face { font-family: "Montserrat"; font-weight: 600; src: url("/brand/fonts/Montserrat-SemiBold.ttf"); }
  @font-face { font-family: "Montserrat"; font-weight: 700; src: url("/brand/fonts/Montserrat-Bold.ttf"); }
  :root { --ink: #07121c; --soft: #374452; --mute: #707c8a; --rule: #e2e7ed; --tint: #f3f6f9; --track: #e4e9ef; --accent: #37bdf8; }
  @page { size: ${rtl ? "A4" : "letter"}; margin: 16mm 17mm; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #fff; }
  body { font-family: ${rtl ? '"Rubik", "Arial Hebrew", "Noto Sans Hebrew", sans-serif' : '"Montserrat", "Rubik", Arial, sans-serif'}; color: var(--soft); font-size: 10pt; line-height: ${rtl ? 1.55 : 1.45}; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  bdi { unicode-bidi: isolate; }
  .top { display: flex; align-items: center; justify-content: space-between; padding-bottom: 9pt; border-bottom: 1.2pt solid var(--ink); margin-bottom: 13pt; }
  .top img { height: 26pt; }
  .top .name { font-family: "Montserrat", sans-serif; font-weight: 700; font-size: 15pt; color: var(--ink); line-height: 1.1; text-align: end; }
  .top .sub { font-size: 8.5pt; color: var(--mute); text-align: end; }
  .kicker { font-size: 8pt; font-weight: 500; color: var(--mute); letter-spacing: ${rtl ? 0 : "0.1em"}; text-transform: uppercase; margin-bottom: 2pt; }
  h1 { font-size: 21pt; font-weight: 700; color: var(--ink); line-height: 1.2; margin: 0 0 4pt; }
  .meta { font-size: 9pt; color: var(--mute); margin: 0 0 4pt; }
  .decision { font-size: 10.5pt; margin: 0 0 12pt; }
  .verdict { background: var(--tint); border-radius: 10pt; padding: 14pt 16pt 12pt; margin-bottom: 6pt; break-inside: avoid; }
  .verdict .row { display: flex; align-items: center; gap: 10pt; margin-bottom: 9pt; }
  .badge { background: ${LABEL_COLOR(label)}; color: var(--ink); font-weight: 700; font-size: 12.5pt; padding: 3pt 11pt; border-radius: 6pt; }
  .badge .en { font-family: "Montserrat", sans-serif; font-size: 9pt; font-weight: 600; opacity: .75; margin-inline-start: 5pt; }
  .verdict .lbl { font-size: 8.5pt; font-weight: 500; color: var(--mute); letter-spacing: ${rtl ? 0 : "0.1em"}; text-transform: uppercase; }
  .verdict .call { font-size: 11.5pt; font-weight: 500; color: var(--ink); margin: 0 0 8pt; }
  .verdict .stats { font-size: 9pt; color: var(--mute); }
  h2 { font-size: 12.5pt; font-weight: 700; color: var(--ink); margin: 12pt 0 6pt; padding-top: 8pt; border-top: 0.75pt solid var(--rule); break-after: avoid; }
  .opt { display: flex; align-items: center; gap: 9pt; margin-bottom: 5pt; break-inside: avoid; }
  .opt .id { width: 18pt; height: 18pt; border-radius: 5pt; background: var(--track); color: var(--soft); font-family: "Montserrat", sans-serif; font-weight: 700; font-size: 9.5pt; display: flex; align-items: center; justify-content: center; flex: none; }
  .opt.best .id { background: var(--ink); color: #fff; }
  .opt .lab { flex: 1; color: var(--ink); font-size: 10pt; }
  .opt.best .lab { font-weight: 500; }
  .opt .rec { font-size: 7.5pt; font-weight: 500; color: var(--accent); margin-inline-start: 6pt; text-transform: uppercase; }
  .opt .bar { width: 120pt; height: 5pt; background: var(--track); border-radius: 3pt; flex: none; position: relative; overflow: hidden; }
  .opt .bar i { position: absolute; inset-block: 0; inset-inline-start: 0; background: #96cdeb; border-radius: 3pt; }
  .opt.best .bar i { background: var(--accent); }
  .opt .sc { width: 26pt; text-align: end; font-family: "Montserrat", sans-serif; font-weight: 700; font-size: 13pt; color: var(--ink); flex: none; }
  .note { font-size: 8.5pt; color: var(--mute); margin: 2pt 0 0; }
  ul { margin: 0; padding: 0; list-style: none; }
  li { position: relative; padding-inline-start: 14pt; margin-bottom: 4pt; break-inside: avoid; }
  li::before { content: ""; position: absolute; inset-inline-start: 2pt; top: 0.62em; width: 4.4pt; height: 4.4pt; border-radius: 50%; background: var(--accent); }
  li .b { font-weight: 500; color: var(--ink); }
  table { width: 100%; border-collapse: collapse; break-inside: avoid; }
  th { font-size: 8pt; font-weight: 500; color: var(--mute); text-align: start; padding: 4pt 5pt; border-bottom: 0.75pt solid var(--rule); text-transform: uppercase; }
  td { font-size: 9.5pt; padding: 3.5pt 5pt; border-bottom: 0.75pt solid var(--rule); }
  .c { text-align: center; }
  td.n { font-family: "Montserrat", sans-serif; font-weight: 600; color: var(--ink); }
  td.who { font-weight: 500; color: var(--ink); }
  .quote { font-size: 10.5pt; font-weight: 500; color: var(--ink); margin: 0 0 4pt; }
  .muted { font-size: 9.5pt; color: var(--mute); margin: 0; }
  .foot { margin-top: 12pt; padding-top: 7pt; border-top: 0.75pt solid var(--rule); font-size: 7.5pt; color: var(--mute); display: flex; justify-content: space-between; gap: 12pt; break-inside: avoid; }
  .foot .tag { font-weight: 600; white-space: nowrap; direction: ltr; unicode-bidi: isolate; }
</style>
</head>
<body>
<div class="top">
  <img src="/brand/ais-horizontal-on-light.png" alt="AI Automation Society">
  <div><div class="name"><bdi>Roast Room</bdi></div><div class="sub">${t.report} · ${esc(date)}</div></div>
</div>

<div class="kicker">${t.decision}</div>
<h1${d(setup.title)}>${esc(setup.title || session.title || "")}</h1>
<p class="meta">${setup.mode === "quick" ? t.quick : t.full} · ${n} ${t.advisors} · ${v.votes ? 3 : 2} ${t.rounds}</p>
${setup.decision ? `<p class="decision"${d(setup.decision)}>${esc(clean(setup.decision))}</p>` : ""}

<div class="verdict">
  <div class="row"><span class="badge">${rtl ? `${esc(labelHe(label))}<span class="en">${esc(label)}</span>` : esc(label)}</span><span class="lbl">${t.call}</span></div>
  <p class="call"${d(v.call)}>${esc(clean(v.call))}</p>
  <div class="stats">${t.confidence} ${v.confidence ?? "-"}/10${votes}</div>
</div>

<h2>${t.scores}</h2>
${scoreRows}
<p class="note">${t.scoreNote}</p>

${v.why?.length ? `<h2>${t.why}</h2><ul>${v.why.slice(0, 3).map((w) => bullet(who(w.seat), w.point)).join("")}</ul>` : ""}

${table}

${v.minority?.quote ? `<h2>${t.watch}</h2>
<p class="quote"${d(v.minority.quote)}><bdi>${esc(who(v.minority.seat))}</bdi>: "${esc(clean(v.minority.quote))}"</p>
${v.minority.would_have_to_be_true ? `<p class="muted"${d(v.minority.would_have_to_be_true)}>${t.right} ${esc(clean(v.minority.would_have_to_be_true))}</p>` : ""}` : ""}

${steps ? `<h2>${t.next}</h2><ul>${steps}</ul>` : ""}

${v.fights?.length ? `<h2>${t.fights}</h2><ul>${v.fights.slice(0, 3).map((f) => bullet(f.crux, f.story)).join("")}</ul>` : ""}

<div class="foot"><span>${t.disclaimer}</span><span class="tag">Roast Room by AI Automation Society</span></div>
</body>
</html>`;
}

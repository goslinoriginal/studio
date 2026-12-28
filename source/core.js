"use strict";
/* =====================================================================
   Studio — a shared business app for Mari & Damien.
   Everything is in this one file: data, sync, screens and pop-ups.
   ===================================================================== */

/* ---------- Small helpers ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const num = v => { const n = parseFloat(String(v ?? "").replace(/[^\d.\-]/g, "")); return isFinite(n) ? n : 0; };
const ymd = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const today = () => ymd(new Date());
const addDays = (dateStr, n) => { const d = new Date(dateStr + "T12:00:00"); d.setDate(d.getDate() + n); return ymd(d); };
const daysBetween = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5);
const money = n => "R " + Number(n || 0).toLocaleString("en-ZA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const moneyShort = n => { n = Number(n || 0); return "R " + (Math.abs(n) >= 100000 ? (n / 1000).toFixed(0) + "k" : Math.round(n).toLocaleString("en-ZA")); };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function niceDate(s, withYear) {
  if (!s) return "";
  const d = new Date(s + "T12:00:00"), t = today();
  const diff = daysBetween(t, s);
  if (!withYear) { if (diff === 0) return "Today"; if (diff === 1) return "Tomorrow"; if (diff === -1) return "Yesterday"; }
  return `${d.getDate()} ${MONTHS[d.getMonth()]}` + (withYear || d.getFullYear() !== new Date().getFullYear() ? ` ${d.getFullYear()}` : "");
}
function timeAgo(ts) {
  const s = (Date.now() - ts) / 1000;
  if (s < 60) return "just now"; if (s < 3600) return Math.floor(s / 60) + "m ago";
  if (s < 86400) return Math.floor(s / 3600) + "h ago"; if (s < 604800) return Math.floor(s / 86400) + "d ago";
  return niceDate(ymd(ts));
}
const initials = s => (String(s || "?").trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("") || "?").toUpperCase();
function waLink(phone, text) {
  let d = String(phone || "").replace(/\D/g, "");
  if (d.startsWith("0")) d = "27" + d.slice(1);
  return "https://wa.me/" + d + (text ? "?text=" + encodeURIComponent(text) : "");
}
function toast(msg) {
  $$(".toast").forEach(t => t.remove());
  const t = document.createElement("div"); t.className = "toast"; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 2600);
}
function download(name, text, type = "application/json") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

/* ---------- Icons (inline SVG, stroke style) ---------- */
const ICON = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  leads: '<path d="M3 4h18l-7 8.5V19l-4 2v-8.5z"/>',
  clients: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.6c2.4.2 4 1.8 4.5 4.4"/>',
  money: '<rect x="2.5" y="5.5" width="19" height="13" rx="2.5"/><circle cx="12" cy="12" r="2.8"/><path d="M6 9v.01M18 15v.01"/>',
  tasks: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3.5 6 1.2 1.2L7 5M3.5 12l1.2 1.2L7 11M3.5 18l1.2 1.2L7 17"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  phone: '<path d="M5 3h3l2 5-2.5 1.5a11 11 0 0 0 7 7L16 14l5 2v3a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
  chat: '<path d="M4 20l1.3-3.9A8 8 0 1 1 8 19.3z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  job: '<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M3 8h18M7 21h10M12 18v3"/>',
  cash: '<path d="M12 3v18M16.5 7.5C16 5.9 14.3 5 12 5c-2.8 0-4.5 1.3-4.5 3.3 0 4.5 9 2.2 9 7 0 2-1.8 3.4-4.5 3.4-2.4 0-4.2-1-4.7-2.8"/>',
  out: '<path d="M12 4v12M7 11l5 5 5-5M5 20h14"/>',
  print: '<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  sync: '<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4"/>',
  design: '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.7 1.8-1.7H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10.5" cy="7.2" r="1.2"/><circle cx="15" cy="7.5" r="1.2"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
};
const icon = (n, extra = "") => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${extra}>${ICON[n] || ""}</svg>`;

/* ---------- Lists the app uses ---------- */
const LEAD_STAGES = [
  { k: "new", label: "New", c: "sky" },
  { k: "contacted", label: "Contacted", c: "lilac" },
  { k: "meeting", label: "Interested", c: "butter" },
  { k: "quoted", label: "Quote sent", c: "accent" },
  { k: "won", label: "Won", c: "sage" },
  { k: "lost", label: "Not now", c: "" },
];
const OPEN_STAGES = ["new", "contacted", "meeting", "quoted"];
// How keen you are on a lead, and whether you've built them a demo website yet.
const PRIORITIES = [{ k: "hot", label: "Hot", c: "accent", rank: 0 }, { k: "warm", label: "Warm", c: "butter", rank: 1 }, { k: "cold", label: "Cold", c: "sky", rank: 3 }];
const prioOf = k => PRIORITIES.find(p => p.k === k);
const prioRank = l => (prioOf(l.priority) || { rank: 2 }).rank;
const DEMO = [{ k: "", label: "No demo yet" }, { k: "made", label: "Demo made", c: "lilac" }, { k: "shown", label: "Demo shown", c: "sage" }];
const demoOf = k => DEMO.find(d => d.k === (k || "")) || DEMO[0];
const LEAD_SORTS = [["priority", "Priority"], ["followup", "Follow-up date"], ["value", "Value"], ["newest", "Newest"], ["name", "A–Z"]];
const stageOf = k => LEAD_STAGES.find(s => s.k === k) || LEAD_STAGES[0];
const LEAD_SOURCES = ["Walked past", "Google Maps", "Facebook", "Instagram", "Referral", "Cold call", "Other"];
const SITE_STATUS = ["No website", "Outdated website", "Facebook page only", "Has a decent site"];
const JOB_STATUS = [
  { k: "todo", label: "Not started", c: "" },
  { k: "content", label: "Getting content", c: "butter" },
  { k: "building", label: "Building", c: "sky" },
  { k: "review", label: "Client review", c: "lilac" },
  { k: "live", label: "Live", c: "sage" },
  { k: "hold", label: "On hold", c: "bad" },
];
const jobStatusOf = k => JOB_STATUS.find(s => s.k === k) || JOB_STATUS[0];
// Have we made this client a website yet? Worked out from their jobs and website link,
// unless you've set it by hand on the client.
const SITE_TAGS = { none: { label: "No website yet", c: "butter" }, wip: { label: "Website in progress", c: "sky" }, hold: { label: "Website on hold", c: "bad" }, made: { label: "Website made", c: "sage" } };
function siteTag(c) {
  if (c.siteMade && SITE_TAGS[c.siteMade]) return c.siteMade;
  const js = S.jobs.filter(j => j.clientId === c.id);
  if (c.website || js.some(j => j.status === "live")) return "made";
  if (js.some(j => j.status !== "hold")) return "wip";
  if (js.length) return "hold";
  return "none";
}
const siteTagPill = c => { const t = SITE_TAGS[siteTag(c)]; return `<span class="pill p-${t.c}">${t.label}</span>`; };
const EXPENSE_CATS = ["Hosting", "Domain", "Software / AI", "Ads & marketing", "Data & airtime", "Transport", "Other"];
const PAY_METHODS = ["EFT", "Cash", "Card", "SnapScan / Zapper", "Other"];

/* ---------- Data ---------- */
// Added to the quote terms in Dec 2026 (also added to terms already saved, once).
const SWITCH_TERM = "Moving from another website company? You may need to cancel your website or hosting plan with them so we can switch you over to Domain Studios. This doesn't include your domain: it must always stay paid, and that's between you and the company you registered it with.";
const COLLS = ["clients", "leads", "jobs", "tasks", "docs", "payments", "expenses"];
// Everything that gets saved and synced. "devices" = phones with notifications switched on.
const DATA_COLLS = [...COLLS, "devices"];
const DEFAULT_SETTINGS = {
  people: ["Damien", "Mari"],
  bizName: "Domain Studios",
  bizTagline: "Websites that make customers choose you",
  bizEmail: "", bizPhone: "", bizAddress: "",
  bank: "",
  // Structured account details for the "Account details" page sent when a quote is accepted.
  bankHolder: "", bankName: "", bankType: "", bankAcc: "", bankBranch: "",
  invPrefix: "INV-", quotePrefix: "Q-",
  terms: 7, quoteValid: 14, vat: 0,
  footer: "Thank you for your business!",
  logo: "", website: "",
  promises: ["Fixed price — agreed before we start", "Hosting included", "Ready in 3–5 business days"],
  // Page 2 of every quote. One per line; glossary lines are "Word: what it means".
  quoteGlossary: [
    "Once-off: Paid one time, for designing and building your website.",
    "Upkeep: A small monthly fee that keeps your website online and up to date, and covers the changes listed on your quote.",
    "Hosting: The place your website lives online so people can visit it.",
    "Domain: Your website's address, like yourbusiness.co.za.",
    "Optional extra: Something you can add if you'd like. It isn't part of the price due now.",
    "Preview: A private link where you see your website before anyone else does.",
    "Go live: The moment your website is switched on for the world to see.",
    "Mobile-friendly: Looks and works properly on phones, where most of your customers will find you.",
  ],
  quoteTerms: [
    "This quote is valid until the date shown on page 1.",
    "The price is fixed for everything listed. If you'd like something extra, we'll quote it first, so there are no surprise costs.",
    "We start once you accept this quote and send us your content: your logo, photos and information about your business.",
    "You'll see a preview before anything goes live, and we'll make your changes.",
    "The once-off amount is paid before your website goes live.",
    "Upkeep is billed monthly. You can stop it any time with one month's notice.",
    "Please only send us photos, logos and text you have the right to use.",
    SWITCH_TERM,
    "We keep your details private and only use them for your project, in line with POPIA.",
  ],
  // Festive look on quotes: "auto" = quotes dated in December, "on" = always, "off" = never.
  festive: "auto",
  // Name printed on the discount line, e.g. "Deck the Domains". Each quote can change it.
  discountName: "",
  pushKey: "", pushWorker: "", tz: "Africa/Johannesburg",
  checklist: ["Get logo & photos", "Get business info & text", "Register domain", "Build first draft", "Client feedback", "Final changes", "Go live", "Send final invoice"],
  updatedAt: 0,
};
const blank = () => ({ v: 1, ...Object.fromEntries(DATA_COLLS.map(c => [c, []])), settings: { ...DEFAULT_SETTINGS }, deleted: {} });

const LS_DATA = "studio_data", LS_CFG = "studio_cfg";
let S = (() => { try { const d = JSON.parse(localStorage.getItem(LS_DATA)); if (d && d.v) { for (const c of DATA_COLLS) d[c] ||= []; d.deleted ||= {}; d.settings = { ...DEFAULT_SETTINGS, ...d.settings }; return d; } } catch {} return blank(); })();
let CFG = (() => { try { return JSON.parse(localStorage.getItem(LS_CFG)) || {}; } catch { return {}; } })();
const saveLocal = () => { try { localStorage.setItem(LS_DATA, JSON.stringify(S)); } catch (e) { toast("Couldn't save on this device: " + e.message); } };
const saveCfg = () => { localStorage.setItem(LS_CFG, JSON.stringify(CFG)); shareWithWorker(); };
// Older copies still have the starter business name and line saved. Swap them for Domain Studios.
(() => {
  const st = S.settings, patch = {};
  if (!String(st.bizName || "").trim() || /^(mari\s*&\s*damien|damien\s*&\s*mari)$/i.test(String(st.bizName).trim())) patch.bizName = "Domain Studios";
  if (!String(st.bizTagline || "").trim() || /^websites for (local|small) businesses$/i.test(String(st.bizTagline).trim())) patch.bizTagline = DEFAULT_SETTINGS.bizTagline;
  if (Object.keys(patch).length) { S.settings = { ...st, ...patch, updatedAt: Date.now() }; saveLocal(); }
})();
// The background helper (sw.js) can't read localStorage, so it gets its own copy of
// the sync details in IndexedDB. It needs them to snooze or tick off a reminder
// straight from a notification.
function idbKV() {
  return new Promise((res, rej) => { const r = indexedDB.open("studio", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}
async function shareWithWorker() {
  try { const db = await idbKV(); const tx = db.transaction("kv", "readwrite"); tx.objectStore("kv").put({ sync: CFG.sync || null, me: CFG.me || "" }, "cfg"); } catch {}
}
const ME = () => CFG.me || S.settings.people[0];
const OTHER = () => S.settings.people.find(p => p !== ME()) || S.settings.people[1];

const get = (coll, id) => S[coll].find(r => r.id === id);
function upsert(coll, rec) {
  const now = Date.now();
  if (!rec.id) { rec.id = uid(); rec.createdAt = now; }
  rec.updatedAt = now; rec.by = ME();
  const i = S[coll].findIndex(r => r.id === rec.id);
  if (i >= 0) S[coll][i] = rec; else S[coll].push(rec);
  commit();
  return rec;
}
function removeRec(coll, id) {
  S[coll] = S[coll].filter(r => r.id !== id);
  S.deleted[id] = Date.now();
  commit();
}
function saveSettings(patch) {
  S.settings = { ...S.settings, ...patch, updatedAt: Date.now() };
  commit();
}
function commit() { saveLocal(); render(); refreshDetail(); scheduleSync(); }

/* Merge two copies of the data. For every record the newest edit wins;
   deleted records stay deleted unless someone edited them afterwards. */
function merge(a, b) {
  if (!b) return canon(a);
  const out = blank();
  out.deleted = { ...(a.deleted || {}) };
  for (const [id, ts] of Object.entries(b.deleted || {})) out.deleted[id] = Math.max(out.deleted[id] || 0, ts);
  for (const c of DATA_COLLS) {
    const map = new Map();
    for (const r of [...(a[c] || []), ...(b[c] || [])]) {
      const cur = map.get(r.id);
      if (!cur || (r.updatedAt || 0) > (cur.updatedAt || 0)) map.set(r.id, r);
    }
    out[c] = [...map.values()].filter(r => !(out.deleted[r.id] >= (r.updatedAt || 0)));
  }
  const sa = a.settings || {}, sb = b.settings || {};
  out.settings = { ...DEFAULT_SETTINGS, ...((sb.updatedAt || 0) > (sa.updatedAt || 0) ? sb : sa) };
  return canon(out);
}
// Same data always serialises the same way, so we can tell if anything really changed.
function canon(d) {
  const out = { v: 1 };
  for (const c of DATA_COLLS) out[c] = [...(d[c] || [])].sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  out.settings = { ...DEFAULT_SETTINGS, ...(d.settings || {}) };
  // forget deletion markers older than 120 days to keep the file small
  const cutoff = Date.now() - 120 * 864e5;
  out.deleted = Object.fromEntries(Object.entries(d.deleted || {}).filter(([, t]) => t > cutoff).sort());
  return out;
}

/* ---------- Sharing between phones: a data file in a private GitHub repo ----------
   Each save is a commit, so GitHub also keeps a full history (a free backup). */
const SYNC = { state: CFG.sync ? "idle" : "off", msg: "", last: 0, busy: false, again: false, timer: null };
const b64enc = s => { const bytes = new TextEncoder().encode(s); let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(bin); };
const b64dec = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, "")), c => c.charCodeAt(0)));

async function ghFetch(path, opts = {}) {
  const { token } = CFG.sync;
  const res = await fetch("https://api.github.com" + path, {
    cache: "no-store", ...opts,
    headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", ...(opts.headers || {}) },
  });
  return res;
}
function ghError(res, j) {
  if (res.status === 401) return "GitHub didn't accept the access token. It may have expired — make a new one in Settings → Sharing.";
  if (res.status === 403) return "The access token isn't allowed to change this repository. Give it Contents: Read and write.";
  if (res.status === 404) return "Couldn't find that repository. Check the name, and that the token can see it.";
  return (j && j.message) || "GitHub error " + res.status;
}
const dataPath = () => `/repos/${encodeURIComponent(CFG.sync.owner)}/${encodeURIComponent(CFG.sync.repo)}/contents/${CFG.sync.path || "studio-data.json"}`;

async function pullRemote() {
  const res = await ghFetch(dataPath() + "?t=" + Date.now());
  if (res.status === 404) {
    const repo = await ghFetch(`/repos/${encodeURIComponent(CFG.sync.owner)}/${encodeURIComponent(CFG.sync.repo)}`);
    if (!repo.ok) throw new Error(ghError(repo));
    return null; // repo exists, data file not created yet
  }
  const j = await res.json().catch(() => null);
  if (!res.ok) throw new Error(ghError(res, j));
  let text;
  if (j.content && j.encoding === "base64") text = b64dec(j.content);
  else { // big file (over 1 MB): ask for the raw contents
    const raw = await ghFetch(dataPath() + "?t=" + Date.now(), { headers: { Accept: "application/vnd.github.raw+json" } });
    text = await raw.text();
  }
  return { sha: j.sha, data: JSON.parse(text) };
}
async function pushRemote(data, sha) {
  const res = await ghFetch(dataPath(), {
    method: "PUT",
    body: JSON.stringify({ message: `Update from ${ME()}'s ${/Mobi|Android|iPhone/i.test(navigator.userAgent) ? "phone" : "computer"}`, content: b64enc(JSON.stringify(data, null, 1)), ...(sha ? { sha } : {}) }),
  });
  if (res.status === 409 || res.status === 422) return false; // someone else saved first — merge again
  if (!res.ok) { const j = await res.json().catch(() => null); throw new Error(ghError(res, j)); }
  return true;
}
async function syncNow(quiet) {
  if (!CFG.sync) return;
  if (!navigator.onLine) { setSync("offline"); return; }
  if (SYNC.busy) { SYNC.again = true; return; }
  SYNC.busy = true; setSync("syncing");
  try {
    for (let attempt = 0; attempt < 5; attempt++) {
      const remote = await pullRemote();
      const merged = merge(S, remote && remote.data);
      const before = JSON.stringify(canon(S));
      S = merged; saveLocal();
      const same = remote && JSON.stringify(canon(remote.data)) === JSON.stringify(merged);
      if (JSON.stringify(merged) !== before) { render(); refreshDetail(); }
      if (same) break;
      if (await pushRemote(merged, remote && remote.sha)) break;
      await new Promise(r => setTimeout(r, 400 + Math.random() * 600));
    }
    SYNC.last = Date.now(); setSync("ok");
    if (!quiet && SYNC.manual) { toast("All synced"); SYNC.manual = false; }
  } catch (e) {
    setSync("error", e.message || String(e));
  } finally {
    SYNC.busy = false;
    if (SYNC.again) { SYNC.again = false; syncNow(true); }
  }
}
function scheduleSync() { if (!CFG.sync) return; clearTimeout(SYNC.timer); setSync("pending"); SYNC.timer = setTimeout(() => syncNow(true), 1200); }
function setSync(state, msg = "") { SYNC.state = state; SYNC.msg = msg; const el = $("#syncBadge"); if (el) el.outerHTML = syncBadge(); }
function syncBadge() {
  const m = {
    off: ["var(--muted)", "This device only"], idle: ["var(--muted)", "Shared"], pending: ["var(--butter)", "Saving…"],
    syncing: ["var(--sky)", "Syncing…"], ok: ["var(--sage)", "Synced"], offline: ["var(--butter)", "Offline — will sync later"], error: ["var(--bad)", "Sync problem"],
  }[SYNC.state] || ["var(--muted)", ""];
  return `<button class="sync" id="syncBadge" data-act="sync-info" title="${esc(SYNC.msg)}"><span class="dot" style="background:${m[0]}"></span>${m[1]}</button>`;
}
// Keep both phones up to date: sync when the app opens, comes back into view, or every minute while open.
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") syncNow(true); });
window.addEventListener("online", () => syncNow(true));
setInterval(() => { if (document.visibilityState === "visible") syncNow(true); }, 60000);

/* ---------- Derived numbers ---------- */
// Each line is once-off (f: "once", the default) or monthly (f: "monthly"), and can be optional (opt: true).
// Optional lines are shown but never added to what's due. On quotes the first month of monthly
// lines is free by default (firstFree), so "due now" is the once-off lines only.
const lineAmt = it => num(it.q || 1) * num(it.p);
const isMonthly = it => it.f === "monthly";
const docTotal = d => {
  const items = d.items || [], add = (f, opt) => items.filter(it => isMonthly(it) === f && !!it.opt === opt).reduce((a, it) => a + lineAmt(it), 0);
  const once = add(false, false), monthly = add(true, false), optOnce = add(false, true), optMonthly = add(true, true);
  const firstFree = d.type === "quote" && d.firstFree !== false;
  const rate = num(d.vat ?? 0) / 100;
  const sub = once + (firstFree ? 0 : monthly);
  const disc = num(d.discount);
  const vat = (sub - disc) * rate;
  return { sub, disc, vat, total: sub - disc + vat, once, monthly, optOnce, optMonthly, firstFree, rate,
    monthlyInc: monthly * (1 + rate), optMonthlyInc: optMonthly * (1 + rate), optOnceInc: optOnce * (1 + rate) };
};
// What the discount line is called on a quote or invoice.
const discLabel = d => String(d.discountName || "").trim() || "Discount";
// Quotes get the festive look in December (by the quote's date), or always / never if set in Settings.
const isFestive = d => d.type === "quote" && (S.settings.festive === "on" || (S.settings.festive !== "off" && String(d.date || "").slice(5, 7) === "12"));
// Domain Studios logo (D mark + wordmark), used on quotes & invoices until another logo is uploaded in Settings.
const DS_LOGO = "data:image/png;base64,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";
const paidOn = d => S.payments.filter(p => p.docId === d.id).reduce((a, p) => a + num(p.amount), 0);
const balance = d => docTotal(d).total - paidOn(d);
function invStatus(d) {
  if (d.type === "quote") {
    if (d.status === "accepted" || d.status === "declined" || d.status === "invoiced") return d.status;
    if (d.status === "sent" && d.validUntil && d.validUntil < today()) return "expired";
    return d.status || "draft";
  }
  const t = docTotal(d).total, p = paidOn(d);
  if (t > 0 && p >= t - 0.005) return "paid";
  if (d.status === "draft" || !d.status) return p > 0 ? "part" : "draft";
  if (d.dueDate && d.dueDate < today()) return "overdue";
  return p > 0 ? "part" : "sent";
}
const STATUS_PILL = {
  draft: ["Draft", ""], sent: ["Sent", "p-sky"], paid: ["Paid", "p-sage"], part: ["Part paid", "p-butter"], overdue: ["Overdue", "p-bad"],
  accepted: ["Accepted", "p-sage"], declined: ["Declined", ""], expired: ["Expired", "p-butter"], invoiced: ["Invoiced", "p-lilac"],
};
const statusPill = d => { const [l, c] = STATUS_PILL[invStatus(d)] || ["", ""]; return `<span class="pill ${c}">${l}</span>`; };
const clientName = id => (get("clients", id) || {}).business || "No client";
function nextDocNumber(type) {
  const prefix = type === "quote" ? S.settings.quotePrefix : S.settings.invPrefix;
  let max = 0;
  for (const d of S.docs) if (d.type === type) { const m = String(d.number || "").match(/(\d+)\s*$/); if (m) max = Math.max(max, +m[1]); }
  return prefix + String(max + 1).padStart(4, "0");
}
function inPeriod(dateStr, period) {
  if (!dateStr) return false;
  const now = new Date(), y = now.getFullYear(), m = now.getMonth();
  const [dy, dm] = dateStr.split("-").map(Number);
  if (period === "month") return dy === y && dm - 1 === m;
  if (period === "last") { const lm = m === 0 ? 11 : m - 1, ly = m === 0 ? y - 1 : y; return dy === ly && dm - 1 === lm; }
  if (period === "year") return dy === y;
  return true;
}

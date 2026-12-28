/* =====================================================================
   Pop-up sheets: details, forms, settings
   ===================================================================== */
const SHEETS = [];
let ignorePop = false;
function openSheet({ title, body, foot = "", onMount, key }) {
  const ov = document.createElement("div");
  ov.className = "overlay"; ov.dataset.key = key || "";
  if (NOANIM) ov.style.animation = "none";
  ov.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"${NOANIM ? ' style="animation:none"' : ""}><div class="sheet-h"><h2>${title}</h2><button class="icon-btn" data-close aria-label="Close">${icon("x")}</button></div>
    <div class="sheet-b">${body}</div>${foot ? `<div class="sheet-f">${foot}</div>` : ""}</div>`;
  document.body.appendChild(ov); SHEETS.push(ov);
  if (!(history.state && history.state.sheet)) history.pushState({ sheet: 1 }, "");
  ov.addEventListener("mousedown", e => { ov._down = e.target === ov; });
  ov.addEventListener("click", e => { if ((e.target === ov && ov._down) || e.target.closest("[data-close]")) closeSheet(); });
  document.body.style.overflow = "hidden";
  onMount && onMount(ov);
  return ov;
}
function closeSheet() {
  const ov = SHEETS.pop(); if (ov) ov.remove();
  if (!SHEETS.length) {
    document.body.style.overflow = "";
    setTimeout(() => { if (!SHEETS.length && history.state && history.state.sheet) { ignorePop = true; history.back(); } }, 60);
  }
}
function closeAll() { while (SHEETS.length) closeSheet(); }
window.addEventListener("popstate", () => {
  if (ignorePop) { ignorePop = false; return; }
  const ov = SHEETS.pop(); if (ov) ov.remove();
  if (SHEETS.length) history.pushState({ sheet: 1 }, ""); else document.body.style.overflow = "";
});
document.addEventListener("keydown", e => { if (e.key === "Escape" && SHEETS.length) closeSheet(); });
// Re-open a detail sheet in place after an edit, so it shows fresh data.
let NOANIM = false;
function refreshTop(fn) {
  const ov = SHEETS.pop(); const sc = ov ? ov.querySelector(".sheet-b").scrollTop : 0;
  if (ov) ov.remove();
  NOANIM = true; try { fn(); } finally { NOANIM = false; }
  const top = SHEETS[SHEETS.length - 1];
  if (ov && top && top !== ov) top.querySelector(".sheet-b").scrollTop = sc;
  if (!SHEETS.length) { document.body.style.overflow = ""; setTimeout(() => { if (!SHEETS.length && history.state && history.state.sheet) { ignorePop = true; history.back(); } }, 60); }
}
// After any change, redraw the detail sheet on top so it shows fresh data
// (unless someone is halfway through typing in it).
function refreshDetail() {
  const top = SHEETS[SHEETS.length - 1]; if (!top || !top.dataset.key) return;
  const a = document.activeElement;
  if (a && top.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.type !== "checkbox" && a.value) return;
  const [k, id] = top.dataset.key.split(":");
  const fn = { lead: leadDetail, client: clientDetail, job: jobDetail, doc: docDetail }[k];
  if (fn) refreshTop(() => fn(id));
}

/* ---------- Generic form ---------- */
function fieldHTML(f, v) {
  const id = "f_" + f.k, cls = `f${f.half ? " half" : ""}`;
  v = v ?? f.def ?? "";
  const lab = `<label for="${id}">${esc(f.label)}${f.req ? " *" : ""}</label>`;
  const hint = f.hint ? `<span class="hint">${f.hint}</span>` : "";
  if (f.type === "select") return `<div class="${cls}">${lab}<select id="${id}" name="${f.k}">${f.options.map(o => { const [ov, ol] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(ov)}" ${String(ov) === String(v) ? "selected" : ""}>${esc(ol)}</option>`; }).join("")}</select>${hint}</div>`;
  if (f.type === "textarea") return `<div class="${cls}">${lab}<textarea id="${id}" name="${f.k}" placeholder="${esc(f.ph || "")}">${esc(v)}</textarea>${hint}</div>`;
  const type = f.type === "money" ? "text" : f.type || "text";
  const extra = f.type === "money" ? 'inputmode="decimal"' : f.type === "tel" ? 'inputmode="tel"' : "";
  return `<div class="${cls}">${lab}<input id="${id}" name="${f.k}" type="${type}" ${extra} value="${esc(f.type === "money" && v !== "" ? num(v) : v)}" placeholder="${esc(f.ph || "")}" ${f.req ? "required" : ""} autocomplete="off">${hint}</div>`;
}
function formSheet({ title, fields, rec = {}, onSave, onDelete, saveLabel = "Save", onMount }) {
  openSheet({
    title,
    body: `<form class="form" id="frm" novalidate>${fields.map(f => fieldHTML(f, rec[f.k])).join("")}</form>`,
    foot: `${onDelete ? `<button class="btn danger" data-del style="flex:0 0 auto">${icon("trash")}</button>` : ""}<button class="btn" data-close>Cancel</button><button class="btn primary" data-save>${saveLabel}</button>`,
    onMount: ov => {
      const save = () => {
        const out = { ...rec };
        for (const f of fields) {
          const el = ov.querySelector(`[name="${f.k}"]`); if (!el) continue;
          out[f.k] = f.type === "money" ? (el.value.trim() === "" ? "" : num(el.value)) : el.value.trim();
        }
        const missing = fields.find(f => f.req && !String(out[f.k] ?? "").trim());
        if (missing) { toast(`Please fill in ${missing.label.toLowerCase()}`); ov.querySelector(`[name="${missing.k}"]`).focus(); return; }
        closeSheet(); onSave(out);
      };
      ov.querySelector("[data-save]").onclick = save;
      ov.querySelector("#frm").onsubmit = e => { e.preventDefault(); save(); };
      if (onDelete) ov.querySelector("[data-del]").onclick = () => { if (confirm("Delete this? It will be removed for both of you.")) { closeSheet(); onDelete(); } };
      onMount && onMount(ov);
      const first = ov.querySelector("input,select,textarea");
      if (first && !rec.id && matchMedia("(min-width:700px)").matches) first.focus();
    },
  });
}
const whoOptions = () => ["Both", ...S.settings.people];
const clientOptions = (allowNone = true) => [...(allowNone ? [["", "— None —"]] : []), ...[...S.clients].sort((a, b) => a.business.localeCompare(b.business)).map(c => [c.id, c.business])];

/* ---------- Notes timeline (used by leads, clients, jobs) ---------- */
function notesBlock(coll, rec) {
  const notes = [...(rec.log || [])].sort((a, b) => b.ts - a.ts);
  return `<div class="section"><div class="section-h"><h2 style="font-size:17px">Notes & history</h2></div>
    <div class="card pad">
      <div style="display:flex;gap:8px"><textarea id="newNote" placeholder="Called them, they want a quote by Friday…" style="flex:1;min-height:44px;border:1px solid var(--line);border-radius:12px;padding:10px;background:var(--surface);font-size:16px;resize:vertical"></textarea>
      <button class="btn primary" data-act="add-note" data-coll="${coll}" data-id="${rec.id}" style="align-self:flex-end">Add</button></div>
      <div style="margin-top:8px">${notes.length ? notes.map(n => `<div class="note"><small>${esc(n.by)} · ${timeAgo(n.ts)}</small><p>${esc(n.text)}</p></div>`).join("") : `<div class="small muted" style="padding:8px 0">No notes yet.</div>`}</div>
    </div></div>`;
}
/* ---------- Designs: links to what's been designed for a lead or client (e.g. Claude artifacts) ---------- */
const fullUrl = u => (/^https?:\/\//i.test(u) ? u : "https://" + u);
function linkSource(u) {
  try { const h = new URL(fullUrl(u)).hostname.replace(/^www\./, ""); return /claude\.(ai|site)$/.test(h) ? "Claude" : /figma\.com$/.test(h) ? "Figma" : /canva\.com$/.test(h) ? "Canva" : /pages\.dev$|workers\.dev$/.test(h) ? "Cloudflare preview" : h; }
  catch { return ""; }
}
function designsBlock(coll, rec) {
  const ds = [...(rec.designs || [])].sort((a, b) => b.ts - a.ts);
  return `<div class="section"><div class="section-h"><h2 style="font-size:17px">Designs</h2><button class="btn sm" data-act="add-design" data-coll="${coll}" data-id="${rec.id}">${icon("plus")}Add link</button></div>
    ${ds.length ? `<div class="card list">${ds.map((d, i) => `<div class="row">
        <a href="${esc(fullUrl(d.url))}" target="_blank" rel="noopener" style="display:flex;align-items:center;gap:12px;flex:1;min-width:0;color:inherit;text-decoration:none">
          <span class="av p-${i === 0 ? "accent" : "lilac"}">${icon("design", 'style="width:18px;height:18px"')}</span>
          <span class="grow" style="min-width:0"><span class="t" style="display:block">${esc(d.title)}${i === 0 && ds.length > 1 ? ` <span class="pill p-sage" style="margin-left:4px">Latest</span>` : ""}</span>
          <span class="s" style="display:block">${esc([linkSource(d.url), d.by, timeAgo(d.ts)].filter(Boolean).join(" · "))}${d.note ? `<br>${esc(d.note)}` : ""}</span></span></a>
        <button class="icon-btn" data-act="edit-design" data-coll="${coll}" data-id="${rec.id}" data-did="${d.id}" aria-label="Edit link">${icon("edit")}</button></div>`).join("")}</div>`
      : `<div class="small muted">No designs yet. When you design something for them in Claude, copy the artifact link and add it here.</div>`}</div>`;
}
function editDesign(coll, recId, did) {
  const parent = get(coll, recId); if (!parent) return;
  const cur = (parent.designs || []).find(d => d.id === did) || {};
  const n = (parent.designs || []).length + 1;
  formSheet({
    title: cur.id ? "Edit design link" : "Add design link",
    fields: [
      { k: "url", label: "Link", type: "url", req: true, ph: "https://claude.ai/…" },
      { k: "title", label: "Name", ph: n === 1 ? "Homepage — first draft" : `Design ${n}` },
      { k: "note", label: "Note (optional)", ph: "What changed, what they said…" },
    ],
    rec: cur, saveLabel: cur.id ? "Save" : "Add link",
    onMount: ov => {
      const inp = ov.querySelector('[name="url"]');
      if (!cur.id && navigator.clipboard && navigator.clipboard.readText) {
        const b = document.createElement("button"); b.type = "button"; b.className = "btn sm"; b.style.marginTop = "6px"; b.innerHTML = icon("copy") + "Paste link";
        b.onclick = async () => { try { inp.value = (await navigator.clipboard.readText()).trim(); } catch { inp.focus(); toast("Long-press the box and tap Paste"); } };
        inp.after(b);
      }
    },
    onSave: r => {
      const url = String(r.url || "").trim().match(/https?:\/\/\S+|[\w-]+(\.[\w-]+)+\S*/);
      if (!url) { toast("That doesn't look like a link"); return; }
      const p = get(coll, recId);
      const d = { id: cur.id || uid(), url: url[0], title: r.title.trim() || (n === 1 ? "First design" : `Design ${n}`), note: r.note.trim(), ts: cur.ts || Date.now(), by: cur.by || ME() };
      const list = (p.designs || []).filter(x => x.id !== d.id);
      upsert(coll, { ...p, designs: [...list, d] });
      toast(cur.id ? "Link updated" : "Design link added");
    },
    onDelete: cur.id ? () => { const p = get(coll, recId); upsert(coll, { ...p, designs: (p.designs || []).filter(x => x.id !== cur.id) }); toast("Link removed"); } : null,
  });
}
function contactActions(r) {
  const b = [];
  if (r.phone) b.push(`<a class="btn sm" href="tel:${esc(r.phone.replace(/\s/g, ""))}">${icon("phone")}Call</a>`, `<a class="btn sm" href="${waLink(r.phone)}" target="_blank" rel="noopener">${icon("chat")}WhatsApp</a>`);
  if (r.email) b.push(`<a class="btn sm" href="mailto:${esc(r.email)}">${icon("mail")}Email</a>`);
  const site = r.website || r.liveUrl;
  if (site) b.push(`<a class="btn sm" href="${esc(/^https?:/.test(site) ? site : "https://" + site)}" target="_blank" rel="noopener">${icon("globe")}Website</a>`);
  if (r.address || r.area) b.push(`<a class="btn sm" href="https://maps.google.com/?q=${encodeURIComponent((r.business || "") + " " + (r.address || r.area))}" target="_blank" rel="noopener">${icon("home")}Map</a>`);
  return b.length ? `<div class="actions">${b.join("")}</div>` : "";
}
const kv = pairs => { const p = pairs.filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== ""); return p.length ? `<dl class="kv">${p.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>` : ""; };
const linkedTasks = id => { const ts = S.tasks.filter(t => t.linkId === id && !t.done); return ts.length ? `<div class="card list" style="margin-top:8px">${ts.map(taskRow).join("")}</div>` : ""; };

/* ---------- Leads ---------- */
const LEAD_FIELDS = () => [
  { k: "business", label: "Business name", req: true, ph: "e.g. Heidelberg Auto Spares" },
  { k: "contact", label: "Contact person", half: true }, { k: "phone", label: "Phone", type: "tel", half: true },
  { k: "email", label: "Email", type: "email", half: true }, { k: "area", label: "Area / town", half: true, ph: "Heidelberg" },
  { k: "industry", label: "Type of business", half: true, ph: "Hair salon, plumber…" },
  { k: "source", label: "Where you found them", type: "select", options: LEAD_SOURCES, half: true },
  { k: "siteStatus", label: "Their website now", type: "select", options: SITE_STATUS, half: true },
  { k: "website", label: "Current site / Facebook link", type: "url", half: true },
  { k: "stage", label: "Stage", type: "select", options: LEAD_STAGES.map(s => [s.k, s.label]), half: true },
  { k: "priority", label: "Priority", type: "select", options: [["", "Not set"], ...PRIORITIES.map(p => [p.k, p.label])], half: true },
  { k: "demo", label: "Demo website", type: "select", options: DEMO.map(d => [d.k, d.label]), half: true },
  { k: "demoUrl", label: "Demo link (optional)", type: "url", ph: "https://… (or add it under Designs)" },
  { k: "value", label: "Possible value (R)", type: "money", half: true, ph: "2500" },
  { k: "owner", label: "Who's handling it", type: "select", options: whoOptions(), half: true, def: ME() },
  { k: "followUp", label: "Follow up on", type: "date", half: true, hint: "Shows on Home when it's due" },
  { k: "notes", label: "Notes", type: "textarea", ph: "What they do, what they need, what you noticed…" },
];
function editLead(rec = { stage: "new", source: LEAD_SOURCES[0], siteStatus: SITE_STATUS[0] }, after) {
  formSheet({
    title: rec.id ? "Edit lead" : "New lead", fields: LEAD_FIELDS(), rec,
    onSave: r => { upsert("leads", r); toast(rec.id ? "Lead updated" : "Lead added"); (after || (() => leadDetail(r.id)))(r); },
    onDelete: rec.id ? () => { removeRec("leads", rec.id); closeAll(); toast("Lead deleted"); } : null,
  });
}
function leadDetail(id) {
  const l = get("leads", id); if (!l) return;
  const s = stageOf(l.stage);
  openSheet({
    key: "lead:" + id, title: esc(l.business),
    body: `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px"><span class="pill p-${s.c}">${s.label}</span>${leadTags(l)}${l.siteStatus ? `<span class="pill">${esc(l.siteStatus)}</span>` : ""}${l.owner && l.owner !== "Both" ? `<span class="pill">${esc(l.owner)}</span>` : ""}</div>
      ${contactActions(l)}
      <div class="card pad"><div class="small muted" style="font-weight:600;margin-bottom:8px">Move to</div>
        <div class="chips" style="padding-bottom:2px;flex-wrap:wrap">${LEAD_STAGES.map(st => `<button class="chip ${l.stage === st.k ? "on" : ""}" data-act="lead-move" data-id="${id}" data-stage="${st.k}">${st.label}</button>`).join("")}</div>
        <div class="small muted" style="font-weight:600;margin:12px 0 8px">Priority</div>
        <div class="chips" style="padding-bottom:2px;flex-wrap:wrap">${PRIORITIES.map(p => `<button class="chip ${l.priority === p.k ? "on" : ""}" data-act="lead-prio" data-id="${id}" data-p="${p.k}">${p.k === "hot" ? "🔥 " : ""}${p.label}</button>`).join("")}</div>
        <div class="small muted" style="font-weight:600;margin:12px 0 8px">Demo website</div>
        <div class="chips" style="padding-bottom:2px;flex-wrap:wrap">${DEMO.map(d => `<button class="chip ${(l.demo || "") === d.k ? "on" : ""}" data-act="lead-demo" data-id="${id}" data-d="${d.k}">${d.label}</button>`).join("")}</div>
        ${demoLink(l) ? `<a class="btn" style="width:100%;margin-top:10px" href="${esc(fullUrl(demoLink(l)))}" target="_blank" rel="noopener">${icon("globe")}Open their demo</a>` : ""}
      </div>
      ${l.clientId && get("clients", l.clientId) ? `<button class="btn" style="width:100%;margin-top:12px" data-act="client" data-id="${l.clientId}">${icon("clients")}Open client: ${esc(clientName(l.clientId))}</button>`
        : `<button class="btn primary" style="width:100%;margin-top:12px" data-act="convert-lead" data-id="${id}">${icon("star")}They said yes — make them a client</button>`}
      <div class="card pad" style="margin-top:12px">${kv([
        ["Contact", esc(l.contact)], ["Phone", esc(l.phone)], ["Email", esc(l.email)], ["Area", esc(l.area)], ["Business type", esc(l.industry)],
        ["Found via", esc(l.source)], ["Current site", l.website ? `<a href="${esc(/^https?:/.test(l.website) ? l.website : "https://" + l.website)}" target="_blank" rel="noopener">${esc(l.website)}</a>` : ""],
        ["Possible value", num(l.value) ? money(l.value) : ""], ["Follow up", l.followUp ? niceDate(l.followUp, true) : ""], ["Notes", esc(l.notes)],
        ["Added", `${niceDate(ymd(l.createdAt), true)}${l.by ? " · last change by " + esc(l.by) : ""}`],
      ])}</div>
      ${designsBlock("leads", l)}
      <div class="section"><div class="section-h"><h2 style="font-size:17px">Reminders</h2><button class="btn sm" data-act="new-task-for" data-id="${id}">${icon("bell")}Remind me</button></div>${linkedTasks(id) || `<div class="small muted">None yet.</div>`}</div>
      ${notesBlock("leads", l)}`,
    foot: `<button class="btn" data-act="edit-lead" data-id="${id}">${icon("edit")}Edit</button><button class="btn" data-act="quote-for-lead" data-id="${id}">${icon("doc")}Quote</button>`,
  });
}
// The demo to open: the link on the lead, or else the newest design link.
const demoLink = l => l.demoUrl || (l.demo && (l.designs || []).length ? [...l.designs].sort((a, b) => b.ts - a.ts)[0].url : "");
function convertLead(id) {
  const l = get("leads", id); if (!l) return;
  const existing = S.clients.find(c => c.business.trim().toLowerCase() === l.business.trim().toLowerCase());
  let c = existing || upsert("clients", { business: l.business, contact: l.contact, phone: l.phone, email: l.email, address: l.area, industry: l.industry, website: "", notes: l.notes, log: [...(l.log || [])], designs: [...(l.designs || [])], fromLead: l.id });
  if (existing && (l.designs || []).length) { const have = new Set((existing.designs || []).map(d => d.id)); c = upsert("clients", { ...existing, designs: [...(existing.designs || []), ...l.designs.filter(d => !have.has(d.id))] }); }
  upsert("leads", { ...l, stage: "won", clientId: c.id, followUp: "" });
  for (const d of S.docs) if (d.leadId === l.id && !d.clientId) upsert("docs", { ...d, clientId: c.id });
  closeAll(); toast(`${l.business} is now a client 🎉`);
  clientDetail(c.id);
}

/* ---------- Clients ---------- */
const CLIENT_FIELDS = () => [
  { k: "business", label: "Business name", req: true },
  { k: "contact", label: "Contact person", half: true }, { k: "phone", label: "Phone", type: "tel", half: true },
  { k: "email", label: "Email", type: "email", half: true }, { k: "industry", label: "Type of business", half: true },
  { k: "address", label: "Address", type: "textarea", ph: "Shows on their invoices" },
  { k: "siteMade", label: "Have we made their website?", type: "select", options: [["", "Work it out from their jobs"], ["none", "No, not yet"], ["wip", "In progress"], ["hold", "On hold"], ["made", "Yes, website made"]], hint: "Leave on “work it out” and it updates itself when a job goes live" },
  { k: "website", label: "Their website (once live)", type: "url", half: true, ph: "www.theirsite.co.za" },
  { k: "domain", label: "Domain name", half: true, ph: "theirsite.co.za" },
  { k: "renewal", label: "Domain / hosting renews on", type: "date", half: true, hint: "You'll get a heads-up 30 days before" },
  { k: "monthly", label: "Monthly upkeep fee (R)", type: "money", half: true, ph: "0" },
  { k: "hosting", label: "Hosting notes", type: "textarea", ph: "Where it's hosted, who pays for what. Don't put passwords here." },
  { k: "notes", label: "Notes", type: "textarea" },
];
function editClient(rec = {}) {
  formSheet({
    title: rec.id ? "Edit client" : "New client", fields: CLIENT_FIELDS(), rec,
    onSave: r => { upsert("clients", r); toast(rec.id ? "Client updated" : "Client added"); if (!rec.id) clientDetail(r.id); else refreshIfOpen("client:" + r.id, () => clientDetail(r.id)); },
    onDelete: rec.id ? () => {
      const n = S.jobs.filter(j => j.clientId === rec.id).length + S.docs.filter(d => d.clientId === rec.id).length;
      if (n && !confirm(`This client has ${n} job(s)/invoice(s). They'll stay, but won't be linked to a client. Continue?`)) return;
      removeRec("clients", rec.id); closeAll(); toast("Client deleted");
    } : null,
  });
}
function refreshIfOpen(key, fn) { const top = SHEETS[SHEETS.length - 1]; if (top && top.dataset.key === key) refreshTop(fn); else fn(); }
function clientDetail(id) {
  const c = get("clients", id); if (!c) return;
  const jobs = S.jobs.filter(j => j.clientId === id);
  const docs = S.docs.filter(d => d.clientId === id).sort((a, b) => (b.date || "") < (a.date || "") ? -1 : 1);
  const paid = S.payments.filter(p => p.clientId === id).reduce((a, p) => a + num(p.amount), 0);
  const owed = docs.filter(d => d.type === "invoice" && ["sent", "part", "overdue"].includes(invStatus(d))).reduce((a, d) => a + balance(d), 0);
  openSheet({
    key: "client:" + id, title: esc(c.business),
    body: `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">${siteTagPill(c)}</div>${contactActions(c)}
      <div class="stats" style="grid-template-columns:repeat(3,1fr)">
        <div class="card stat"><small>Paid you</small><b style="font-size:19px">${moneyShort(paid)}</b></div>
        <div class="card stat"><small>Owes</small><b style="font-size:19px;color:${owed ? "var(--butter)" : "inherit"}">${moneyShort(owed)}</b></div>
        <div class="card stat"><small>Upkeep</small><b style="font-size:19px">${num(c.monthly) ? moneyShort(c.monthly) : "—"}</b></div>
      </div>
      <div class="card pad" style="margin-top:12px">${kv([
        ["Contact", esc(c.contact)], ["Phone", esc(c.phone)], ["Email", esc(c.email)], ["Business type", esc(c.industry)], ["Address", esc(c.address)],
        ["Website", c.website ? `<a href="${esc(/^https?:/.test(c.website) ? c.website : "https://" + c.website)}" target="_blank" rel="noopener">${esc(c.website)}</a>` : ""],
        ["Domain", esc(c.domain)], ["Renews", c.renewal ? niceDate(c.renewal, true) : ""], ["Hosting", esc(c.hosting)], ["Notes", esc(c.notes)],
      ]) || `<span class="small muted">No details yet — tap Edit to add some.</span>`}</div>
      ${designsBlock("clients", c)}
      <div class="section"><div class="section-h"><h2 style="font-size:17px">Jobs</h2><button class="btn sm" data-act="new-job-for" data-id="${id}">${icon("plus")}Job</button></div>
        ${jobs.length ? `<div class="card list">${jobs.map(jobRow).join("")}</div>` : `<div class="small muted">No jobs yet.</div>`}</div>
      <div class="section"><div class="section-h"><h2 style="font-size:17px">Quotes & invoices</h2><span style="display:flex;gap:6px"><button class="btn sm" data-act="new-quote-for" data-id="${id}">${icon("plus")}Quote</button><button class="btn sm" data-act="new-invoice-for" data-id="${id}">${icon("plus")}Invoice</button></span></div>
        ${docs.length ? `<div class="card list">${docs.map(docRow).join("")}</div>` : `<div class="small muted">Nothing yet.</div>`}</div>
      <div class="section"><div class="section-h"><h2 style="font-size:17px">Reminders</h2><button class="btn sm" data-act="new-task-for" data-id="${id}">${icon("bell")}Remind me</button></div>${linkedTasks(id) || `<div class="small muted">None yet.</div>`}</div>
      ${notesBlock("clients", c)}`,
    foot: `<button class="btn" data-act="edit-client" data-id="${id}">${icon("edit")}Edit</button><button class="btn" data-act="new-payment-for" data-id="${id}">${icon("cash")}Payment</button>`,
  });
}

/* ---------- Jobs ---------- */
const JOB_FIELDS = () => [
  { k: "clientId", label: "Client", type: "select", options: clientOptions(false), req: true },
  { k: "title", label: "What you're building", req: true, ph: "5-page website" },
  { k: "status", label: "Status", type: "select", options: JOB_STATUS.map(s => [s.k, s.label]), half: true },
  { k: "price", label: "Price (R)", type: "money", half: true },
  { k: "start", label: "Start date", type: "date", half: true }, { k: "due", label: "Due date", type: "date", half: true },
  { k: "liveUrl", label: "Live link / preview link", type: "url", ph: "https://…" },
  { k: "notes", label: "Notes", type: "textarea", ph: "Pages, colours, what they want…" },
];
function editJob(rec = {}) {
  if (!S.clients.length) { toast("Add a client first"); editClient(); return; }
  if (!rec.id) rec = { status: "todo", start: today(), checklist: S.settings.checklist.map(t => ({ t, done: false })), ...rec };
  formSheet({
    title: rec.id ? "Edit job" : "New job", fields: JOB_FIELDS(), rec,
    onSave: r => { upsert("jobs", r); toast(rec.id ? "Job updated" : "Job added"); refreshIfOpen("job:" + r.id, () => jobDetail(r.id)); },
    onDelete: rec.id ? () => { removeRec("jobs", rec.id); closeAll(); toast("Job deleted"); } : null,
  });
}
function jobDetail(id) {
  const j = get("jobs", id); if (!j) return;
  const ck = j.checklist || [], done = ck.filter(x => x.done).length;
  const docs = S.docs.filter(d => d.jobId === id);
  openSheet({
    key: "job:" + id, title: esc(j.title),
    body: `<button class="btn sm ghost" style="padding-left:0;margin-top:-6px" data-act="client" data-id="${j.clientId}">${icon("clients")}${esc(clientName(j.clientId))}</button>
      <div class="card pad" style="margin-top:6px"><div class="small muted" style="font-weight:600;margin-bottom:8px">Status</div>
        <div class="chips" style="padding-bottom:2px;flex-wrap:wrap">${JOB_STATUS.map(s => `<button class="chip ${(j.status || "todo") === s.k ? "on" : ""}" data-act="job-move" data-id="${id}" data-stage="${s.k}">${s.label}</button>`).join("")}</div></div>
      <div class="card pad" style="margin-top:12px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b>Checklist</b><span class="small muted">${done}/${ck.length}</span></div>
        <div class="progress"><i style="width:${ck.length ? Math.round(done / ck.length * 100) : 0}%"></i></div>
        <div style="margin-top:6px">${ck.map((x, i) => `<label class="check ${x.done ? "done" : ""}"><input type="checkbox" ${x.done ? "checked" : ""} data-act="job-check" data-id="${id}" data-i="${i}"><span style="flex:1">${esc(x.t)}</span><button class="btn ghost sm" data-act="job-uncheck-del" data-id="${id}" data-i="${i}" aria-label="Remove" style="padding:4px;color:var(--muted)">${icon("x", 'style="width:15px;height:15px"')}</button></label>`).join("")}</div>
        <div style="display:flex;gap:8px;margin-top:6px"><input id="newStep" placeholder="Add a step…" style="flex:1;border:1px solid var(--line);border-radius:10px;padding:9px 10px;background:var(--surface);font-size:16px;min-width:0"><button class="btn sm" data-act="job-add-step" data-id="${id}">Add</button></div>
      </div>
      <div class="card pad" style="margin-top:12px">${kv([
        ["Price", num(j.price) ? money(j.price) : ""], ["Started", j.start ? niceDate(j.start, true) : ""], ["Due", j.due ? niceDate(j.due, true) : ""],
        ["Link", j.liveUrl ? `<a href="${esc(j.liveUrl)}" target="_blank" rel="noopener">${esc(j.liveUrl)}</a>` : ""], ["Notes", esc(j.notes)],
      ]) || `<span class="small muted">Tap Edit to add a price and dates.</span>`}</div>
      <div class="section"><div class="section-h"><h2 style="font-size:17px">Quotes & invoices</h2><span style="display:flex;gap:6px"><button class="btn sm" data-act="quote-for-job" data-id="${id}">${icon("plus")}Quote</button><button class="btn sm" data-act="invoice-for-job" data-id="${id}">${icon("plus")}Invoice</button></span></div>
        ${docs.length ? `<div class="card list">${docs.map(docRow).join("")}</div>` : `<div class="small muted">None yet.</div>`}</div>
      ${notesBlock("jobs", j)}`,
    foot: `<button class="btn" data-act="edit-job" data-id="${id}">${icon("edit")}Edit</button>`,
  });
}

/* ---------- Quotes & invoices ---------- */
function newDoc(type, preset = {}) {
  const t = today();
  return {
    type, number: nextDocNumber(type), date: t, status: "draft", vat: S.settings.vat,
    ...(type === "invoice" ? { dueDate: addDays(t, num(S.settings.terms) || 7) } : { validUntil: addDays(t, num(S.settings.quoteValid) || 14) }),
    items: [{ d: "", q: 1, p: "" }], notes: "", discountName: S.settings.discountName || "", ...preset,
  };
}
function editDoc(rec) {
  const isQ = rec.type === "quote";
  const leadOpt = rec.leadId && get("leads", rec.leadId);
  const items = (rec.items && rec.items.length ? rec.items : [{ d: "", q: 1, p: "" }]).map(x => ({ ...x }));
  const itemRow = (it, i) => `<div class="it" data-i="${i}"><input class="d" placeholder="Description" value="${esc(it.d)}" data-k="d"><button type="button" class="x" data-rm="${i}" aria-label="Remove line">×</button>
    <input class="p" inputmode="decimal" placeholder="Price" value="${esc(it.p)}" data-k="p">
    <select class="fq" data-k="f" aria-label="How often"><option value="once"${isMonthly(it) ? "" : " selected"}>Once-off</option><option value="monthly"${isMonthly(it) ? " selected" : ""}>Monthly</option></select>
    <label class="opt"><input type="checkbox" data-k="opt"${it.opt ? " checked" : ""}>Optional</label></div>`;
  openSheet({
    title: `${rec.id ? "Edit" : "New"} ${isQ ? "quote" : "invoice"}`,
    body: `<div class="form">
      ${fieldHTML({ k: "number", label: isQ ? "Quote number" : "Invoice number", half: true }, rec.number)}
      ${fieldHTML({ k: "clientId", label: "Client", type: "select", half: true, options: [...(leadOpt && !rec.clientId ? [["", "Lead: " + leadOpt.business]] : [["", "— Pick a client —"]]), ...clientOptions(false)] }, rec.clientId)}
      ${fieldHTML({ k: "date", label: "Date", type: "date", half: true }, rec.date)}
      ${isQ ? fieldHTML({ k: "validUntil", label: "Valid until", type: "date", half: true }, rec.validUntil) : fieldHTML({ k: "dueDate", label: "Due date", type: "date", half: true }, rec.dueDate)}
      <div class="f"><label>Items</label><div class="items" id="items">${items.map(itemRow).join("")}</div>
        <button class="btn sm" id="addItem" type="button" style="align-self:flex-start">${icon("plus")}Add line</button>
        <div class="small muted" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">Quick add: ${["Website design", "Domain (1 year)", "Hosting (1 year)", "Monthly upkeep", "Logo design", "Extra page"].map(q => `<button type="button" class="pill" data-quick="${q}" style="border:0;cursor:pointer">${q}</button>`).join("")}</div>
        <div class="small muted" style="margin-top:2px">Optional lines show on the ${isQ ? "quote" : "invoice"} but aren't added to the total.</div></div>
      ${isQ ? `<div class="f"><label class="check"><input type="checkbox" name="firstFree"${rec.firstFree !== false ? " checked" : ""}><span>First month of monthly charges is free (not due now)</span></label></div>` : ""}
      ${fieldHTML({ k: "discountName", label: "Discount name", half: true, ph: "e.g. Deck the Domains" }, rec.discountName)}
      ${fieldHTML({ k: "discount", label: "Discount (R)", type: "money", half: true }, rec.discount)}
      ${fieldHTML({ k: "vat", label: "VAT %", type: "money", hint: "Leave 0 if you're not VAT registered" }, rec.vat ?? 0)}
      ${fieldHTML({ k: "notes", label: "Note on the " + (isQ ? "quote" : "invoice"), type: "textarea", ph: isQ ? "What's included, timeline, 50% deposit to start…" : "Optional" }, rec.notes)}
      <div class="f"><div class="card pad" style="display:flex;justify-content:space-between;align-items:center"><span class="muted" id="docTotalLabel">Total</span><span style="text-align:right"><b id="docTotal" style="font-family:var(--display);font-size:22px;display:block"></b><span class="small muted" id="docMonthly"></span></span></div></div>
    </div>`,
    foot: `${rec.id ? `<button class="btn danger" data-del style="flex:0 0 auto">${icon("trash")}</button>` : ""}<button class="btn" data-close>Cancel</button><button class="btn primary" data-save>Save</button>`,
    onMount: ov => {
      const box = ov.querySelector("#items");
      const read = () => $$(".it", box).map(r => ({ d: r.querySelector('[data-k="d"]').value, q: 1, p: r.querySelector('[data-k="p"]').value, f: r.querySelector('[data-k="f"]').value, opt: r.querySelector('[data-k="opt"]').checked }));
      const ffree = () => { const el = ov.querySelector('[name="firstFree"]'); return el ? el.checked : false; };
      const val = k => ov.querySelector(`[name="${k}"]`).value;
      const recalc = () => {
        const t = docTotal({ type: rec.type, items: read(), discount: val("discount"), vat: val("vat"), firstFree: ffree() });
        $("#docTotalLabel", ov).textContent = t.monthly || t.optMonthly ? "Due now" : "Total";
        $("#docTotal", ov).textContent = money(t.total);
        $("#docMonthly", ov).textContent = [t.monthly ? `then ${money(t.monthlyInc)} / month` : "", t.optMonthly ? `optional ${money(t.optMonthlyInc)} / month` : "", t.optOnce ? `optional once-off ${money(t.optOnceInc)}` : ""].filter(Boolean).join(" · ");
      };
      const redraw = list => { box.innerHTML = list.map(itemRow).join(""); recalc(); };
      ov.addEventListener("input", recalc); ov.addEventListener("change", recalc);
      box.addEventListener("click", e => { const b = e.target.closest("[data-rm]"); if (b) { const l = read(); l.splice(+b.dataset.rm, 1); redraw(l.length ? l : [{ d: "", q: 1, p: "" }]); } });
      $("#addItem", ov).onclick = () => { redraw([...read(), { d: "", q: 1, p: "" }]); $$(".it", box).pop().querySelector("input").focus(); };
      $$("[data-quick]", ov).forEach(b => b.onclick = () => { const l = read().filter(x => x.d || num(x.p)); redraw([...l, { d: b.dataset.quick, q: 1, p: "", f: b.dataset.quick === "Monthly upkeep" ? "monthly" : "once" }]); $$(".it", box).pop().querySelector('[data-k="p"]').focus(); });
      recalc();
      ov.querySelector("[data-save]").onclick = () => {
        const out = { ...rec, number: val("number").trim() || nextDocNumber(rec.type), clientId: val("clientId"), date: val("date"), discount: val("discount") === "" ? "" : num(val("discount")), discountName: val("discountName").trim(), vat: num(val("vat")), notes: val("notes").trim(),
          items: read().filter(x => x.d.trim() || num(x.p)).map(x => ({ d: x.d.trim(), q: 1, p: num(x.p), ...(x.f === "monthly" ? { f: "monthly" } : {}), ...(x.opt ? { opt: true } : {}) })) };
        if (isQ) { out.validUntil = val("validUntil"); out.firstFree = ffree(); } else out.dueDate = val("dueDate");
        if (!out.clientId && !out.leadId) { toast("Pick a client"); return; }
        if (!out.items.length) { toast("Add at least one line"); return; }
        if (S.docs.some(d => d.id !== rec.id && d.type === rec.type && d.number === out.number)) { toast(`${out.number} is already used`); return; }
        closeSheet(); upsert("docs", out); toast("Saved"); refreshIfOpen("doc:" + out.id, () => docDetail(out.id));
      };
      if (rec.id) ov.querySelector("[data-del]").onclick = () => {
        const pays = S.payments.filter(p => p.docId === rec.id);
        if (!confirm(`Delete ${rec.number}?${pays.length ? " Its payments will stay in your income." : ""}`)) return;
        closeSheet(); removeRec("docs", rec.id); closeAll(); toast("Deleted");
      };
    },
  });
}
/* ---------- The quote the customer sees: page 1 sells, page 2 explains ----------
   No quote number (that's just for us). Included work is shown as one bundle with one price,
   upkeep is shown per month and per day, extras are clearly optional, and it ends with one
   easy next step. Terms and a glossary live on page 2 so page 1 stays clean. */
function quoteHTML(d) {
  const st = S.settings, c = get("clients", d.clientId) || {}, lead = d.leadId && get("leads", d.leadId);
  const who = c.business ? c : lead || {};
  const business = String(who.business || "").trim(), contact = String(who.contact || "").trim();
  const T = docTotal(d), items = (d.items || []).filter(it => String(it.d || "").trim() || num(it.p));
  const fest = isFestive(d), dName = String(d.discountName || "").trim();
  const inc = items.filter(it => !it.opt && !isMonthly(it)), incMonthly = items.filter(it => !it.opt && isMonthly(it)), extras = items.filter(it => it.opt);
  const monthlyOnly = !inc.length && T.monthly > 0;
  const team = (st.people || []).filter(Boolean).join(" & "), bizName = st.bizName || "Domain Studios";
  const wa = st.bizPhone ? waLink(st.bizPhone) : "", site = String(st.website || "").replace(/^https?:\/\//, "");
  const perDay = x => `R${Math.max(1, Math.round(x / 30))}`;
  const brand = st.logo
    ? `<div class="qbrand"><img class="mark" src="${esc(st.logo)}" alt=""><span class="qword">${esc(bizName)}</span></div>`
    : `<div class="qbrand"><img src="${DS_LOGO}" alt="${esc(bizName)}"></div>`;
  const meta = `<div class="qmeta"><b>Website quote</b>${niceDate(d.date, true)}</div>`;
  const foot = `<footer class="qfoot"><span>From <b>${esc(team || bizName)}</b>${team ? ` · ${esc(bizName)}` : ""}</span><span>${esc([site, st.bizEmail, st.bizPhone].filter(Boolean).join("  ·  "))}</span></footer>`;
  const was = T.disc ? T.sub * (1 + T.rate) : 0;

  // The price card
  const invest = monthlyOnly
    ? `<div class="qinvest"><span class="eyebrow">Your investment</span><div class="qamt">${money(T.monthlyInc)}<small>/month</small></div>
        <div class="qday">That's about ${perDay(T.monthlyInc)} a day</div>
        <div class="qchips">${T.firstFree ? `<span class="qchip">First month free</span>` : ""}<span class="qchip ghost">Fixed price</span></div></div>`
    : `<div class="qinvest"><span class="eyebrow">${T.monthly && !T.firstFree ? "Due now" : "Your investment"}</span>
        ${was ? `<div class="qwas"><s>${money(was)}</s><span>${esc(dName || (fest ? "Festive offer" : "Special offer"))}: you save ${money(T.disc * (1 + T.rate))}</span></div>` : ""}
        <div class="qamt">${money(T.total)}</div>
        <div class="qchips"><span class="qchip">Fixed price</span><span class="qchip ghost">Once-off</span>${T.vat ? `<span class="qchip ghost">Incl. VAT</span>` : ""}</div>
        ${T.monthly && !T.firstFree ? `<div class="qday">Includes your first month of upkeep</div>` : ""}</div>`;
  const monthlyCard = T.monthly && !monthlyOnly
    ? `<div class="qmonthly"><span class="eyebrow">Then, to keep it running</span><div class="qamt2">${money(T.monthlyInc)}<small> /month</small></div>
        <div class="qday">That's about ${perDay(T.monthlyInc)} a day</div>
        ${incMonthly.length ? `<div class="qmitems">${incMonthly.map(it => esc(it.d)).join("<br>")}</div>` : ""}
        ${T.firstFree ? `<span class="qchip free">Your first month is free</span>` : ""}</div>`
    : "";
  const checks = (monthlyOnly ? incMonthly : inc).map(it => `<li><i>✓</i><span>${esc(it.d)}</span></li>`).join("");

  const page1 = `<section class="qpage q1">
    <header class="qhero">
      <div class="qtop">${brand}${meta}</div>
      ${fest ? `<div class="qseason">✦ Season's greetings ✦</div>` : ""}
      <h1>${fest ? "Unwrap a website" : "A website"} that makes customers choose <em>${business ? esc(business) : "you"}</em>.</h1>
      ${contact || business ? `<p class="qfor">Prepared for <b>${esc(contact || business)}</b>${contact && business ? ` at ${esc(business)}` : ""}</p>` : ""}
    </header>
    <div class="qbody">
      ${checks ? `<h2 class="qh">What you're getting</h2><ul class="qchecks">${checks}</ul>` : ""}
      ${d.notes ? `<div class="qnote"><span class="eyebrow">A note for you</span>${esc(d.notes)}</div>` : ""}
      <div class="qprice">${invest}${monthlyCard}</div>
      ${extras.length ? `<div class="qextras"><h2 class="qh">Want to add more?</h2><div class="qegrid">${extras.map(it => `<div class="qextra"><b>${esc(it.d)}</b><span>${money(lineAmt(it) * (1 + T.rate))}${isMonthly(it) ? "<small>/mo</small>" : ""}</span></div>`).join("")}</div>
        <p>Optional, and not in the price above. Just tell us if you'd like ${extras.length > 1 ? "any of them" : "it"}.</p></div>` : ""}
      ${(st.promises || []).length ? `<div class="qpromise">${st.promises.map(p => `<span><i>✓</i>${esc(p)}</span>`).join("")}</div>` : ""}
      <div class="qcta">
        <div><h3>Ready when you are</h3><p>Reply <b>“Yes”</b> on WhatsApp and we'll get started.</p>
          ${wa ? `<a class="qwa" href="${wa}"><i></i>WhatsApp ${esc(st.bizPhone)}</a>` : ""}</div>
        ${d.validUntil ? `<div class="qhold">⏳ This price is held for you until ${niceDate(d.validUntil, true)}</div>` : ""}
        <div class="qsteps"><div><b>Say yes</b>Reply on WhatsApp</div><div><b>Send your content</b>Logo, photos and a few words about you</div><div><b>Preview &amp; go live</b>Check it, tweak it, launch it</div></div>
      </div>
      <p class="qover">The small print and what the words mean are on page 2.</p>
    </div>
    ${foot}
  </section>`;

  const gloss = (st.quoteGlossary || []).map(line => { const i = line.indexOf(":"); return i > 0 ? [line.slice(0, i).trim(), line.slice(i + 1).trim()] : [line.trim(), ""]; });
  const page2 = `<section class="qpage q2">
    <header class="qhero small"><div class="qtop">${brand}${meta}</div><div class="qtitle">The small print, made simple</div></header>
    <div class="qbody">
      ${gloss.length ? `<h2 class="qh">What the words mean</h2><dl class="qgloss">${gloss.map(([w, m]) => `<div><dt>${esc(w)}</dt>${m ? `<dd>${esc(m)}</dd>` : ""}</div>`).join("")}</dl>` : ""}
      ${(st.quoteTerms || []).length ? `<h2 class="qh">Terms</h2><ol class="qterms">${st.quoteTerms.map(t => `<li>${esc(t)}</li>`).join("")}</ol>` : ""}
      <div class="qaccept"><p><b>Happy with everything?</b> Reply “Yes” on WhatsApp, or sign below.</p><div class="qsign"><div>Name &amp; signature</div><div>Date</div></div></div>
      <p class="qthanks">${fest ? "Wishing you a merry Christmas and a prosperous New Year." : esc(st.footer || "Thank you for considering us.")}${team ? ` — <b>${esc(team)}</b>` : ""}</p>
    </div>
    ${foot}
  </section>`;
  const busy = inc.length + extras.length + (T.monthly && !monthlyOnly ? 2 : 0) + (d.notes ? Math.ceil(String(d.notes).length / 110) + 1 : 0);
  return `<div class="qdoc${fest ? " fest" : ""}${busy > 8 ? " long" : ""}">${page1}${page2}</div>`;
}
/* ---------- Account details: sent when a customer accepts a quote ----------
   Only what someone needs to pay you: no ID number or home address. */
const bankRows = () => { const st = S.settings; return [["Account holder", st.bankHolder], ["Bank", st.bankName], ["Account type", st.bankType], ["Account number", st.bankAcc], ["Branch code", st.bankBranch]].filter(r => String(r[1] || "").trim()); };
const bankText = () => bankRows().length ? bankRows().map(([k, v]) => `${k}: ${v}`).join("\n") : String(S.settings.bank || "").trim();
const payRef = d => { const c = get("clients", d.clientId), l = d.leadId && get("leads", d.leadId); return String((c && c.business) || (l && l.business) || "Your business name").trim(); };
function accountHTML(d) {
  const st = S.settings, T = docTotal(d), ref = payRef(d), team = (st.people || []).filter(Boolean).join(" & "), bizName = st.bizName || "Domain Studios";
  const site = String(st.website || "").replace(/^https?:\/\//, ""), wa = st.bizPhone ? waLink(st.bizPhone) : "";
  const rows = bankRows(), once = T.monthly && !T.firstFree ? T.total : T.total;
  const brand = st.logo ? `<div class="qbrand"><img class="mark" src="${esc(st.logo)}" alt=""><span class="qword">${esc(bizName)}</span></div>` : `<div class="qbrand"><img src="${DS_LOGO}" alt="${esc(bizName)}"></div>`;
  const proof = [st.bizPhone && `WhatsApp ${st.bizPhone}`, st.bizEmail].filter(Boolean).join(" or ");
  return `<div class="qdoc acct"><section class="qpage">
    <header class="qhero"><div class="qtop">${brand}<div class="qmeta"><b>Account details</b>${niceDate(today(), true)}</div></div>
      <h1>Welcome aboard, <em>${esc(ref)}</em>.</h1>
      <p class="qfor">Thank you for choosing us. Here's everything you need to get your website started.</p></header>
    <div class="qbody">
      <div class="qprice">
        <div class="qinvest"><span class="eyebrow">Amount to pay</span><div class="qamt">${money(once)}</div>
          <div class="qchips"><span class="qchip">Once-off</span>${T.monthly && !T.firstFree ? `<span class="qchip ghost">Incl. first month</span>` : ""}</div>
          ${T.monthly ? `<div class="qday">Then ${money(T.monthlyInc)} a month for upkeep${T.firstFree ? ", starting after your free first month" : ""}.</div>` : ""}</div>
        <div class="qmonthly qref"><span class="eyebrow">Use this reference</span><div class="qrefv">${esc(ref)}</div><div class="qday">So we can match your payment to your website.</div></div>
      </div>
      <h2 class="qh" style="margin-top:26px">Our bank details</h2>
      ${rows.length ? `<dl class="qbank">${rows.map(([k, v]) => `<div${k === "Account number" ? ' class="big"' : ""}><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`
        : st.bank ? `<div class="qnote">${esc(st.bank)}</div>` : `<div class="qnote">Add your bank details in Settings → On your quotes &amp; invoices.</div>`}
      <div class="qcta">
        <div><h3>What happens next</h3></div>
        <div class="qsteps"><div><b>Make the payment</b>EFT, using the reference above</div><div><b>Send proof of payment</b>${esc(proof || "Reply to our message")}</div><div><b>Send your content</b>Logo, photos and a few words about you</div></div>
        ${wa ? `<div><a class="qwa" href="${wa}"><i></i>WhatsApp ${esc(st.bizPhone)}</a></div>` : ""}
      </div>
      <div class="qsafe"><b>🔒 Stay safe:</b> our bank details will never change by message. If you ever get new bank details "from us", call ${esc(st.bizPhone || "us")} before paying.</div>
      <p class="qthanks">We can't wait to build this with you.${team ? ` — <b>${esc(team)}</b>` : ""}</p>
    </div>
    <footer class="qfoot"><span>From <b>${esc(team || bizName)}</b>${team ? ` · ${esc(bizName)}` : ""}</span><span>${esc([site, st.bizEmail, st.bizPhone].filter(Boolean).join("  ·  "))}</span></footer>
  </section></div>`;
}
function acctMessage(d) {
  const c = get("clients", d.clientId) || {}, name = (c.contact || "").split(" ")[0], T = docTotal(d);
  return `Hi${name ? " " + name : ""}, thank you for going ahead with us! 🎉\n\nAmount to pay: ${money(T.total)}${T.monthly ? `\n(Then ${money(T.monthlyInc)}/month upkeep${T.firstFree ? " after your free first month" : ""})` : ""}\n\n${bankText()}\nReference: ${payRef(d)}\n\nPlease send proof of payment here, along with your logo and photos, and we'll get started.\n\nThanks!\n${ME()} – ${S.settings.bizName}`;
}
function accountSheet(id) {
  const d = get("docs", id); if (!d) return;
  openSheet({
    key: "acct:" + id, title: "Account details",
    body: `<div class="actions"><button class="btn sm primary" data-act="acct-print" data-id="${id}">${icon("print")}PDF / Print</button><button class="btn sm" data-act="acct-wa" data-id="${id}">${icon("chat")}WhatsApp as text</button></div>
      ${bankRows().length ? "" : `<p class="small" style="color:var(--bad)">Add your bank details in Settings first (On your quotes &amp; invoices).</p>`}
      ${accountHTML(d)}`,
  });
}
function paperHTML(d) {
  if (d.type === "quote") return quoteHTML(d);
  const st = S.settings, c = get("clients", d.clientId) || {}, lead = d.leadId && get("leads", d.leadId);
  const who = c.business ? c : lead || {};
  const toLines = c.business ? [c.contact, c.address, c.email, c.phone] : lead ? [lead.contact, lead.area, lead.email, lead.phone] : [];
  const T = docTotal(d), { sub, disc, vat, total } = T, paid = paidOn(d), isQ = d.type === "quote", due = Math.max(0, total - paid);
  const recurring = T.monthly || T.optMonthly || T.optOnce, monthlyNow = !T.firstFree && T.monthly;
  const fest = isFestive(d), dName = String(d.discountName || "").trim();
  const words = String(st.bizName || "").trim().split(/\s+/), last = words.length > 1 ? words.pop() : "";
  const wordmark = `${esc(words.join(" "))}${last ? ` <span>${esc(last)}</span>` : ""}`;
  const business = who.business || "your business";
  const headline = isQ ? `${fest ? "Unwrap a website" : "A website"} that makes customers choose <em>${esc(business)}</em>.` : due <= 0.005 && total > 0 ? `Paid in full. Thank you, <em>${esc(business)}</em>.` : `Invoice for <em>${esc(business)}</em>`;
  const contact = [st.website, st.bizEmail, st.bizPhone].filter(Boolean);
  const promises = (st.promises || []).filter(Boolean);
  const star = `<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M5 0l1.2 3.8L10 5 6.2 6.2 5 10 3.8 6.2 0 5l3.8-1.2z"/></svg>`;
  const bow = `<svg class="bow" viewBox="0 0 44 26" aria-hidden="true"><path d="M22 13C16 2 5 0 5 7.5S16 14 22 13z" fill="#D4AF5F" stroke="#9C7A2E" stroke-width="1.2"/><path d="M22 13C28 2 39 0 39 7.5S28 14 22 13z" fill="#D4AF5F" stroke="#9C7A2E" stroke-width="1.2"/><path d="M20 13l-6 12 4.5-1.4L21 26zM24 13l6 12-4.5-1.4L23 26z" fill="#B8913C"/><circle cx="22" cy="13" r="3.6" fill="#E9CB85" stroke="#9C7A2E" stroke-width="1.2"/></svg>`;
  return `<div class="paper${fest ? " fest" : ""}${recurring ? " long" : ""}">
    <div class="hero">
      ${fest ? `<div class="lights" aria-hidden="true"></div><div class="sparkle" aria-hidden="true"></div>` : ""}
      <div class="ptop">
        <div class="brand">${st.logo ? `<img src="${esc(st.logo)}" alt=""><div><div class="word">${wordmark}</div>${st.bizTagline ? `<div class="tag">${esc(st.bizTagline)}</div>` : ""}</div>` : `<div><img class="lockup" src="${DS_LOGO}" alt="${esc(st.bizName || "Domain Studios")}">${st.bizTagline ? `<div class="tag">${esc(st.bizTagline)}</div>` : ""}</div>`}</div>
        <div class="docno"><div class="kind">${isQ ? "Quote" : "Invoice"}</div><div class="no">${esc(d.number)}</div></div>
      </div>
      ${fest ? `<div class="season">${star}Season's greetings${star}</div>` : ""}
      <div class="headline">${headline}</div>
      <div class="facts">
        <div><b>Date</b>${niceDate(d.date, true)}</div>
        ${isQ ? (d.validUntil ? `<div><b>Valid until</b>${niceDate(d.validUntil, true)}</div>` : "") : (d.dueDate ? `<div><b>Due</b>${niceDate(d.dueDate, true)}</div>` : "")}
        ${isQ && disc && dName ? `<div><b>${fest ? "Festive offer" : "Offer"}</b>${esc(dName)}</div>` : ""}
      </div>
    </div>
    <div class="body">
      <div class="parties">
        <div class="party for"><span class="eyebrow">${isQ ? "Prepared for" : "Billed to"}</span><strong>${esc(who.business || "—")}</strong>${esc(toLines.filter(Boolean).join("\n"))}</div>
        <div class="party"><span class="eyebrow">From</span><strong>${esc(st.bizName)}</strong>${esc([st.bizPhone, st.bizEmail, st.bizAddress].filter(Boolean).join("\n"))}</div>
      </div>
      <table><thead><tr><th class="i">#</th><th>${isQ ? "What you get" : "Description"}</th><th class="r">Price</th></tr></thead>
        <tbody>${(d.items || []).map((it, i) => { const mo = isMonthly(it) ? "<small>/mo</small>" : ""; return `<tr${it.opt ? ' class="optrow"' : ""}><td class="i">${String(i + 1).padStart(2, "0")}</td><td class="d">${esc(it.d)}${mo || it.opt ? `<span class="ltags">${mo ? `<span class="ltag">Monthly</span>` : ""}${it.opt ? `<span class="ltag opt">Optional</span>` : ""}</span>` : ""}</td><td class="r">${money(lineAmt(it))}${mo}</td></tr>`; }).join("")}</tbody></table>
      <div class="sum">
        ${fest && disc ? `<div class="gifttag"><i class="hole"></i><span class="eyebrow">Festive offer</span><b>${esc(dName || "Festive discount")}</b><span class="save">You save ${money(disc)}</span></div>` : ""}
        ${disc || vat || recurring || (!isQ && paid) ? `<div class="lines">
          ${recurring ? `<div><span>Once-off</span><span>${money(T.once)}</span></div>${monthlyNow ? `<div><span>${isQ ? "First month" : "Monthly"}</span><span>${money(T.monthly)}</span></div>` : ""}${isQ && T.firstFree && T.monthly ? `<div class="free"><span>First month of monthly</span><span>Free</span></div>` : ""}` : disc || vat ? `<div><span>Subtotal</span><span>${money(sub)}</span></div>` : ""}
          ${disc ? `<div class="disc"><span>${esc(dName || (fest ? "Festive discount" : "Discount"))}</span><span>−${money(disc)}</span></div>` : ""}
          ${vat ? `<div><span>VAT (${num(d.vat)}%)</span><span>${money(vat)}</span></div>` : ""}
          ${!isQ && paid ? `<div><span>Total</span><span>${money(total)}</span></div><div><span>Paid</span><span>−${money(paid)}</span></div>` : ""}
        </div>` : ""}
        <div class="total${!isQ && due <= 0.005 && total > 0 ? " paid" : ""}${fest ? " gift" : ""}">${fest ? bow : ""}<div class="eyebrow">${isQ ? (recurring ? "Due now" : "Total") : paid ? "Balance due" : "Amount due"}</div><div class="amt">${money(isQ ? total : due)}</div>${isQ ? `<span class="chip">Fixed price</span>` : due <= 0.005 && total > 0 ? `<span class="chip">Paid ✓</span>` : ""}</div>
      </div>
      ${recurring ? `<div class="recur">
        ${T.monthly ? `<div class="rbox"><span class="eyebrow">Monthly</span><div class="ramt">${money(T.monthlyInc)}<small> / month</small></div><div class="rsub">${isQ && T.firstFree ? "Starts after your free first month" : "Billed every month"}</div></div>` : ""}
        ${T.optMonthly || T.optOnce ? `<div class="rbox opt"><span class="eyebrow">Optional extras</span><div class="ramt">${T.optMonthly ? `${money(T.optMonthlyInc)}<small> / month</small>` : money(T.optOnceInc)}</div><div class="rsub">${T.optMonthly && T.optOnce ? `Plus ${money(T.optOnceInc)} once-off. ` : ""}Only if you choose ${T.optMonthly + T.optOnce > 0 && (d.items || []).filter(it => it.opt).length > 1 ? "them" : "it"}${isQ && T.firstFree && T.optMonthly ? ", from month 2" : ""}</div></div>` : ""}
      </div>` : ""}
      ${d.notes ? `<div class="notes"><span class="eyebrow">${isQ ? "About this quote" : "Note"}</span>${esc(d.notes)}</div>` : ""}
      ${isQ && promises.length ? `<div class="h4">Our promise to you</div><div class="promises">${promises.map(p => `<div class="promise"><i>✓</i><span>${esc(p)}</span></div>`).join("")}</div>` : ""}
      ${isQ ? `<div class="h4">What happens next</div><div class="steps">
          <div class="step"><b>Say yes</b>Reply on WhatsApp or email, or sign below.</div>
          <div class="step"><b>Send your content</b>Your logo, photos and a bit about your business.</div>
          <div class="step"><b>We build, you review</b>You see a preview and we make your changes.</div>
          <div class="step"><b>Go live</b>Your site goes live, ready for customers.</div></div>
        <div class="sign"><div>Accepted by (name & signature)</div><div>Date</div></div>` : ""}
      ${!isQ && bankText() && due > 0.005 ? `<div class="bank"><span class="eyebrow">Banking details</span>${esc(bankText())}\n<b>Reference: ${esc(d.number)}</b></div>` : ""}
      <div class="thanks">${fest ? `${st.footer ? esc(st.footer) + " " : ""}Wishing you a merry Christmas and a prosperous New Year. — <b>${esc(st.bizName)}</b>` : `${esc(st.footer)}${st.bizName ? ` — <b>${esc(st.bizName)}</b>` : ""}`}</div>
    </div>
    ${contact.length ? `<div class="foot">${contact.map((x, i) => i === 0 ? `<b>${esc(x)}</b>` : `<span>${esc(x)}</span>`).join("")}</div>` : ""}
  </div>`;
}
function docDetail(id) {
  const d = get("docs", id); if (!d) return;
  const isQ = d.type === "quote", st = invStatus(d), pays = S.payments.filter(p => p.docId === id);
  const btns = [];
  if (st === "draft") btns.push(`<button class="btn sm primary" data-act="doc-sent" data-id="${id}">${icon("check")}Mark as sent</button>`);
  if (!isQ && st !== "paid") btns.push(`<button class="btn sm primary" data-act="pay-doc" data-id="${id}">${icon("cash")}Record payment</button>`);
  if (isQ && !["accepted", "invoiced", "declined"].includes(st)) btns.push(`<button class="btn sm" data-act="quote-accept" data-id="${id}">${icon("check")}Accepted</button>`, `<button class="btn sm" data-act="quote-decline" data-id="${id}">Declined</button>`);
  if (isQ && st !== "invoiced" && st !== "declined") btns.push(`<button class="btn sm" data-act="quote-to-inv" data-id="${id}">${icon("doc")}Turn into invoice</button>`);
  openSheet({
    key: "doc:" + id, title: `${isQ ? "Quote" : "Invoice"} ${esc(d.number)}`,
    body: `<div style="display:flex;gap:6px;align-items:center;margin-bottom:10px">${statusPill(d)}<span class="small muted">${esc(clientName(d.clientId) === "No client" && d.leadId ? (get("leads", d.leadId) || {}).business || "" : clientName(d.clientId))}</span></div>
      <div class="actions">${btns.join("")}
        <button class="btn sm" data-act="doc-print" data-id="${id}">${icon("print")}PDF / Print</button>
        ${isQ ? `<button class="btn sm" data-act="doc-acct" data-id="${id}">${icon("cash")}Account details</button>` : ""}
        <button class="btn sm" data-act="doc-wa" data-id="${id}">${icon("chat")}WhatsApp</button>
        <button class="btn sm" data-act="doc-mail" data-id="${id}">${icon("mail")}Email</button>
        <button class="btn sm" data-act="doc-dup" data-id="${id}">${icon("copy")}Copy</button></div>
      ${pays.length ? `<div class="card list" style="margin-bottom:12px">${pays.map(payRow).join("")}</div>` : ""}
      ${paperHTML(d)}
      <p class="small muted" style="margin-top:10px">Tip: “PDF / Print” lets you save a PDF — pick “Save as PDF” as the printer, then share it on WhatsApp or email.</p>`,
    foot: `<button class="btn" data-act="edit-doc" data-id="${id}">${icon("edit")}Edit</button>`,
  });
}
function printHTML(html, title) {
  $("#print").innerHTML = html;
  const old = document.title; document.title = title;
  setTimeout(() => { window.print(); setTimeout(() => { document.title = old; }, 500); }, 50);
}
function printDoc(d) {
  $("#print").innerHTML = paperHTML(d);
  const old = document.title;
  const lead = d.leadId && get("leads", d.leadId), biz = clientName(d.clientId) === "No client" && lead ? lead.business : clientName(d.clientId);
  document.title = d.type === "quote" ? `Website quote - ${biz} - ${S.settings.bizName || "Domain Studios"}` : `${d.number} - ${biz}`;
  setTimeout(() => { window.print(); setTimeout(() => { document.title = old; }, 500); }, 50);
}
// Make an uploaded logo small enough to keep in the shared data file.
function shrinkImage(file, max) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const cv = document.createElement("canvas"); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
      res(file.type === "image/jpeg" ? cv.toDataURL("image/jpeg", 0.85) : cv.toDataURL("image/png"));
    };
    img.onerror = rej; img.src = url;
  });
}
function docMessage(d) {
  const c = get("clients", d.clientId) || {}, isQ = d.type === "quote", { total } = docTotal(d);
  const name = (c.contact || "").split(" ")[0];
  const rec0 = docTotal(d); let m = `Hi${name ? " " + name : ""}, here's ${isQ ? "our quote" : `your invoice ${d.number}`} for ${money(total)}${isQ && (rec0.monthly || rec0.optMonthly) ? " due now" : ""}.`;
  if (!isQ) { const b = balance(d); if (b < total) m += ` Balance due: ${money(b)}.`; if (d.dueDate) m += ` Due ${niceDate(d.dueDate, true)}.`; if (bankText()) m += `\n\nBanking details:\n${bankText()}\nRef: ${d.number}`; }
  else {
    const disc = docTotal(d).disc, nm = String(d.discountName || "").trim();
    if (disc) m += ` That includes ${nm ? `our ${nm} discount` : "a discount"} of ${money(disc)}.`;
    const T = docTotal(d);
    if (T.monthly) m += ` After that it's ${money(T.monthlyInc)} a month${T.firstFree ? ", starting after your free first month" : ""}.`;
    if (T.optMonthly) m += ` Optional extras: ${money(T.optMonthlyInc)} a month, only if you want them.`;
    if (d.validUntil) m += ` It's valid until ${niceDate(d.validUntil, true)}.`;
  }
  return m + `\n\nThanks!\n${ME()} – ${S.settings.bizName}`;
}

/* ---------- Payments & expenses ---------- */
function editPayment(rec = {}) {
  const open = S.docs.filter(d => d.type === "invoice" && (invStatus(d) !== "paid" || d.id === rec.docId));
  rec = { date: today(), method: "EFT", ...rec };
  formSheet({
    title: rec.id ? "Edit payment" : "Money in",
    fields: [
      { k: "docId", label: "For invoice", type: "select", options: [["", "— Not linked to an invoice —"], ...open.map(d => [d.id, `${d.number} · ${clientName(d.clientId)} · ${money(balance(d) + (d.id === rec.docId ? num(rec.amount) : 0))} due`])] },
      { k: "clientId", label: "Client", type: "select", options: clientOptions(true) },
      { k: "amount", label: "Amount (R)", type: "money", req: true, half: true }, { k: "date", label: "Date paid", type: "date", half: true },
      { k: "method", label: "How they paid", type: "select", options: PAY_METHODS, half: true },
      { k: "note", label: "Note", half: true, ph: "Deposit, final payment…" },
    ],
    rec,
    onMount: ov => {
      const sel = ov.querySelector('[name="docId"]');
      sel.onchange = () => { const d = get("docs", sel.value); if (d) { ov.querySelector('[name="clientId"]').value = d.clientId || ""; if (!rec.id) ov.querySelector('[name="amount"]').value = balance(d).toFixed(2); } };
      if (rec.docId && !rec.id) sel.onchange();
    },
    onSave: r => {
      if (num(r.amount) <= 0) { toast("Amount must be more than 0"); return; }
      upsert("payments", r);
      const d = r.docId && get("docs", r.docId);
      if (d && d.status === "draft") upsert("docs", { ...d, status: "sent" });
      toast(d && invStatus(get("docs", d.id)) === "paid" ? `${d.number} is fully paid 🎉` : "Payment saved");
      const top = SHEETS[SHEETS.length - 1];
      if (top && top.dataset.key) { const [k, id] = top.dataset.key.split(":"); refreshTop(() => ({ doc: docDetail, client: clientDetail })[k]?.(id)); }
    },
    onDelete: rec.id ? () => { removeRec("payments", rec.id); toast("Payment deleted"); } : null,
  });
}
function editExpense(rec = {}) {
  formSheet({
    title: rec.id ? "Edit expense" : "Money out",
    fields: [
      { k: "desc", label: "What for", req: true, ph: "Domain for Joe's Plumbing" },
      { k: "amount", label: "Amount (R)", type: "money", req: true, half: true }, { k: "date", label: "Date", type: "date", half: true },
      { k: "cat", label: "Category", type: "select", options: EXPENSE_CATS, half: true },
      { k: "clientId", label: "For a client? (optional)", type: "select", options: clientOptions(true), half: true },
      { k: "note", label: "Note", type: "textarea" },
    ],
    rec: { date: today(), cat: EXPENSE_CATS[0], ...rec },
    onSave: r => { if (num(r.amount) <= 0) { toast("Amount must be more than 0"); return; } upsert("expenses", r); toast("Expense saved"); },
    onDelete: rec.id ? () => { removeRec("expenses", rec.id); toast("Expense deleted"); } : null,
  });
}

/* ---------- Reminders ---------- */
function editTask(rec = {}) {
  const links = [["", "— Nothing —"], ...[...S.clients].sort((a, b) => a.business.localeCompare(b.business)).map(c => [c.id, "Client: " + c.business]), ...S.leads.filter(l => OPEN_STAGES.includes(l.stage)).map(l => [l.id, "Lead: " + l.business])];
  rec = { who: ME(), date: today(), ...rec };
  formSheet({
    title: rec.id ? "Edit reminder" : "New reminder",
    fields: [
      { k: "title", label: "What", req: true, ph: "Call Sipho about the quote" },
      { k: "date", label: "Day", type: "date", half: true }, { k: "time", label: "Time (optional)", type: "time", half: true, hint: pushReady() ? "No time? It pings at 8am." : "" },
      { k: "who", label: "For", type: "select", options: whoOptions(), half: true },
      { k: "linkId", label: "About", type: "select", options: links, half: true },
      { k: "notes", label: "Notes", type: "textarea" },
    ],
    rec, saveLabel: rec.id ? "Save" : "Add reminder",
    onMount: ov => {
      if (rec.id && !rec.done) {
        // Snooze buttons at the top (this is also where you land when you tap a notification)
        const box = document.createElement("div"); box.className = "card pad"; box.style.marginBottom = "12px";
        box.innerHTML = `<div class="small" style="font-weight:600;margin-bottom:8px">${isSnoozed(rec) ? `Snoozed until ${esc(snoozeLabel(rec.snoozeUntil))} · <a href="#" data-unsnooze>Cancel snooze</a>` : "Snooze"}</div>
          <div class="chips" style="padding:0;flex-wrap:wrap">${SNOOZES.map(([k, l]) => `<button type="button" class="chip" data-snooze="${k}">${l}</button>`).join("")}</div>`;
        box.onclick = e => {
          const b = e.target.closest("[data-snooze],[data-unsnooze]"); if (!b) return;
          e.preventDefault(); e.stopPropagation();
          const t = get("tasks", rec.id); if (!t) return;
          closeSheet();
          if (b.dataset.snooze) { const at = snoozeTime(b.dataset.snooze); upsert("tasks", { ...t, snoozeUntil: at }); toast("Snoozed until " + snoozeLabel(at)); }
          else { const { snoozeUntil, ...rest } = t; upsert("tasks", rest); toast("Snooze cancelled"); }
        };
        ov.querySelector("#frm").before(box);
      }
      if (rec.id) {
        const f = ov.querySelector(".sheet-f");
        const b = document.createElement("button"); b.className = "btn"; b.style.flex = "0 0 auto"; b.title = "Add to phone calendar"; b.innerHTML = icon("cal");
        b.onclick = () => icsFor(rec); f.insertBefore(b, f.children[1]);
      }
    },
    onSave: r => {
      if (r.date !== rec.date || r.time !== rec.time) delete r.snoozeUntil; // new time replaces the snooze
      upsert("tasks", r); toast(rec.id ? "Reminder updated" : "Reminder added");
      const top = SHEETS[SHEETS.length - 1];
      if (top && top.dataset.key) { const [k, id] = top.dataset.key.split(":"); refreshTop(() => ({ lead: leadDetail, client: clientDetail })[k]?.(id)); }
    },
    onDelete: rec.id ? () => { removeRec("tasks", rec.id); toast("Reminder deleted"); } : null,
  });
}
function icsFor(t) {
  if (!t.date) { toast("Give it a day first"); return; }
  const d = t.date.replace(/-/g, ""), stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const escI = s => String(s || "").replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/[,;]/g, m => "\\" + m);
  let start, end;
  if (t.time) { const tm = t.time.replace(":", "") + "00"; start = `DTSTART:${d}T${tm}`; const e = new Date(`${t.date}T${t.time}:00`); e.setMinutes(e.getMinutes() + 30); end = `DTEND:${ymd(e).replace(/-/g, "")}T${String(e.getHours()).padStart(2, "0")}${String(e.getMinutes()).padStart(2, "0")}00`; }
  else { start = `DTSTART;VALUE=DATE:${d}`; end = `DTEND;VALUE=DATE:${addDays(t.date, 1).replace(/-/g, "")}`; }
  const link = t.linkId && (get("clients", t.linkId) || get("leads", t.linkId));
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Studio//EN", "BEGIN:VEVENT", `UID:${t.id}@studio`, `DTSTAMP:${stamp}`, start, end,
    `SUMMARY:${escI(t.title)}`, `DESCRIPTION:${escI([link ? link.business : "", t.notes].filter(Boolean).join("\n"))}`,
    "BEGIN:VALARM", t.time ? "TRIGGER:-PT15M" : "TRIGGER:PT8H", "ACTION:DISPLAY", `DESCRIPTION:${escI(t.title)}`, "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  download(`reminder-${t.date}.ics`, ics, "text/calendar");
}

/* ---------- Settings ---------- */
function settingsSheet() {
  const st = S.settings, sy = CFG.sync;
  openSheet({
    key: "settings", title: "Settings",
    body: `
      <div class="section-h"><h2 style="font-size:17px">You</h2></div>
      <div class="card pad"><div class="small muted" style="margin-bottom:8px">This device belongs to</div>
        <div class="who" style="margin:0">${st.people.map(p => `<button class="${ME() === p ? "on" : ""}" data-act="pick-me" data-id="${esc(p)}">${esc(p)}</button>`).join("")}</div>
        <div class="small muted" style="margin:14px 0 8px">Look</div>
        <div class="chips" style="padding:0">${[["auto", "Match phone"], ["light", "Light"], ["dark", "Dark"]].map(([k, l]) => `<button class="chip ${(CFG.theme || "auto") === k ? "on" : ""}" data-act="theme" data-id="${k}">${l}</button>`).join("")}</div>
      </div>

      <div class="section-h section"><h2 style="font-size:17px">Share between your phones</h2></div>
      <div class="card pad">${sy ? `
        <p style="margin:0 0 8px">${syncBadge()}<br><span class="small muted">Saving to <b>${esc(sy.owner)}/${esc(sy.repo)}</b> on GitHub. ${SYNC.last ? "Last synced " + timeAgo(SYNC.last) + "." : ""}</span></p>
        ${SYNC.state === "error" ? `<p class="small" style="color:var(--bad);margin:0 0 8px">${esc(SYNC.msg)}</p>` : ""}
        <div class="actions" style="margin:0"><button class="btn sm primary" data-act="sync-now">${icon("sync")}Sync now</button><button class="btn sm" data-act="invite">${icon("copy")}Copy invite link for ${esc(OTHER())}</button><button class="btn sm danger" data-act="unlink">Unlink this device</button></div>
        <p class="small muted" style="margin:10px 0 0">The invite link contains your access key — only send it to ${esc(OTHER())}, privately.</p>`
      : `<p class="small" style="margin-top:0">Right now everything is saved on this device only. To share with ${esc(OTHER())}, the app keeps one data file in a <b>private</b> GitHub repository (free). Every change is saved there, so GitHub also keeps a full history as a backup.</p>
        <details><summary style="cursor:pointer;font-weight:600;font-size:14px">How to set it up (5 minutes, once)</summary>
          <ol class="small" style="padding-left:18px;line-height:1.6">
            <li>On github.com, make a new repository called <b>studio-data</b>. Set it to <b>Private</b>.</li>
            <li>Go to your profile picture → Settings → Developer settings → Personal access tokens → <b>Fine-grained tokens</b> → Generate new token.</li>
            <li>Name it “Studio”, set expiry to 1 year, under Repository access choose <b>Only select repositories</b> → studio-data.</li>
            <li>Under Permissions → Repository permissions, set <b>Contents</b> to <b>Read and write</b>. Generate it and copy the token.</li>
            <li>Fill in the boxes below and tap Connect. Then tap “Copy invite link” and send it to ${esc(OTHER())}.</li>
          </ol></details>
        <div class="form" style="margin-top:10px">
          ${fieldHTML({ k: "s_owner", label: "GitHub username", half: true, ph: "goslinoriginal" }, "goslinoriginal")}
          ${fieldHTML({ k: "s_repo", label: "Repository", half: true }, "studio-data")}
          ${fieldHTML({ k: "s_token", label: "Access token", type: "password", ph: "github_pat_…" }, "")}
        </div>
        <button class="btn primary" style="width:100%;margin-top:12px" data-act="connect">${icon("sync")}Connect</button>
        <div class="small muted" style="margin:16px 0 6px">Or, if ${esc(OTHER())} already set it up, paste their invite link:</div>
        <div style="display:flex;gap:8px"><input id="joinLink" placeholder="https://…#join=…" style="flex:1;min-width:0;border:1px solid var(--line);border-radius:12px;padding:10px;background:var(--surface);font-size:16px"><button class="btn" data-act="join-paste">Join</button></div>`}
      </div>

      <div class="section-h section"><h2 style="font-size:17px">Notifications</h2></div>
      <div class="card pad">${notifySection()}</div>

      <div class="section-h section"><h2 style="font-size:17px">On your quotes & invoices</h2></div>
      <div class="card pad"><form class="form" id="setForm">
        ${fieldHTML({ k: "bizName", label: "Business name", half: true }, st.bizName)}
        ${fieldHTML({ k: "bizTagline", label: "Line under the name", half: true }, st.bizTagline)}
        ${fieldHTML({ k: "bizPhone", label: "Phone", type: "tel", half: true }, st.bizPhone)}
        ${fieldHTML({ k: "bizEmail", label: "Email", type: "email", half: true }, st.bizEmail)}
        ${fieldHTML({ k: "bizAddress", label: "Address (optional)", type: "textarea" }, st.bizAddress)}
        ${fieldHTML({ k: "bankHolder", label: "Account holder", half: true, ph: "J M Prinsloo t/a Domain Studios" }, st.bankHolder)}
        ${fieldHTML({ k: "bankName", label: "Bank", half: true, ph: "Capitec Bank" }, st.bankName)}
        ${fieldHTML({ k: "bankType", label: "Account type", half: true, ph: "Business (Entrepreneur)" }, st.bankType)}
        ${fieldHTML({ k: "bankBranch", label: "Branch code", half: true, ph: "470010" }, st.bankBranch)}
        ${fieldHTML({ k: "bankAcc", label: "Account number", ph: "Used on the Account details page and invoices" }, st.bankAcc)}
        ${fieldHTML({ k: "bank", label: "Extra banking note on invoices (optional)", type: "textarea", ph: "Only needed if you want different wording on invoices" }, st.bank)}
        ${fieldHTML({ k: "invPrefix", label: "Invoice number starts with", half: true }, st.invPrefix)}
        ${fieldHTML({ k: "quotePrefix", label: "Quote number starts with", half: true }, st.quotePrefix)}
        ${fieldHTML({ k: "terms", label: "Days to pay an invoice", type: "money", half: true }, st.terms)}
        ${fieldHTML({ k: "quoteValid", label: "Days a quote is valid", type: "money", half: true }, st.quoteValid)}
        ${fieldHTML({ k: "vat", label: "Default VAT %", type: "money", half: true }, st.vat)}
        ${fieldHTML({ k: "footer", label: "Thank-you line", half: true }, st.footer)}
        ${fieldHTML({ k: "website", label: "Website", half: true, ph: "domainstudios.co.za" }, st.website)}
        ${fieldHTML({ k: "promises", label: "Promises on quotes (one per line)", type: "textarea" }, (st.promises || []).join("\n"))}
        ${fieldHTML({ k: "quoteGlossary", label: "Quote page 2: what the words mean (one per line, “Word: meaning”)", type: "textarea" }, (st.quoteGlossary || []).join("\n"))}
        ${fieldHTML({ k: "quoteTerms", label: "Quote page 2: terms (one per line)", type: "textarea" }, (st.quoteTerms || []).join("\n"))}
        ${fieldHTML({ k: "discountName", label: "Discount name on new quotes", half: true, ph: "e.g. Deck the Domains", hint: "You can still change it on each quote" }, st.discountName)}
        ${fieldHTML({ k: "festive", label: "Festive look on quotes", type: "select", half: true, options: [["auto", "December only"], ["on", "Always on"], ["off", "Off"]] }, st.festive || "auto")}
        ${fieldHTML({ k: "people", label: "Your two names (comma between)", half: true }, st.people.join(", "))}
        ${fieldHTML({ k: "checklist", label: "Steps for every new job (one per line)", type: "textarea" }, st.checklist.join("\n"))}
      </form>
      <div style="display:flex;align-items:center;gap:12px;margin-top:12px">
        <div style="width:64px;height:48px;border-radius:10px;background:#090B1F;display:grid;place-items:center;flex:none">${st.logo ? `<img src="${esc(st.logo)}" alt="" style="max-width:52px;max-height:36px">` : `<img src="${DS_LOGO}" alt="" style="max-width:56px">`}</div>
        <div class="small" style="flex:1"><b>Logo on quotes & invoices</b><br><span class="muted">${st.logo ? "A PNG with a see-through background looks best on the dark header." : "Using the Domain Studios logo. Add another logo file here only if you want to replace it."}</span></div>
        <label class="btn sm">${st.logo ? "Change" : "Add"}<input type="file" accept="image/*" id="logoFile" hidden></label>${st.logo ? `<button class="btn sm ghost" data-act="logo-remove">Remove</button>` : ""}
      </div>
      <button class="btn primary" style="width:100%;margin-top:12px" data-act="save-settings">Save details</button></div>

      <div class="section-h section"><h2 style="font-size:17px">Backup</h2></div>
      <div class="card pad"><p class="small muted" style="margin-top:0">Download everything as one file, or load a backup file back in.</p>
        <div class="actions" style="margin:0"><button class="btn sm" data-act="export">${icon("out")}Download backup</button><label class="btn sm">${icon("doc")}Restore backup<input type="file" accept="application/json,.json" id="importFile" hidden></label><button class="btn sm" data-act="export-csv">${icon("doc")}Income & expenses (CSV)</button></div>
      </div>
      <p class="small muted" style="text-align:center;margin:20px 0 4px">Studio · made for ${esc(st.people.join(" & "))}</p>`,
    onMount: ov => {
      ov.querySelector("#logoFile").onchange = async e => {
        const f = e.target.files[0]; if (!f) return;
        try { saveSettings({ logo: await shrinkImage(f, 360) }); toast("Logo saved"); refreshTop(settingsSheet); }
        catch { toast("Couldn't read that image"); }
      };
      ov.querySelector("#importFile").onchange = async e => {
        const f = e.target.files[0]; if (!f) return;
        try {
          const d = JSON.parse(await f.text());
          if (!d || !d.v || !Array.isArray(d.clients)) throw new Error("not a Studio backup");
          if (!confirm("Merge this backup into your data? Nothing you have now will be lost — newer edits win.")) return;
          S = merge(S, d); commit(); toast("Backup loaded"); refreshTop(settingsSheet);
        } catch (err) { toast("Couldn't read that file: " + err.message); }
      };
    },
  });
}

/* =====================================================================
   Actions (one click handler for the whole app)
   ===================================================================== */
const ACT = {
  "tab": id => { VIEW = id; UI.q = ""; render(); window.scrollTo(0, 0); },
  "goto-money": id => { VIEW = "money"; UI.moneySeg = id; UI.period = "all"; render(); window.scrollTo(0, 0); },
  "goto-jobs": () => { VIEW = "clients"; UI.clientSeg = "jobs"; render(); window.scrollTo(0, 0); },
  "lead-stage": id => { UI.leadStage = id; render(); },
  "client-seg": id => { UI.clientSeg = id; render(); },
  "money-seg": id => { UI.moneySeg = id; render(); },
  "period": id => { UI.period = id; render(); },
  "task-filter": id => { UI.taskFilter = id; render(); },
  "settings": () => settingsSheet(),
  "sync-info": () => { if (!CFG.sync) settingsSheet(); else if (SYNC.state === "error") { toast(SYNC.msg); } else { SYNC.manual = true; syncNow(); } },
  "fab": () => {
    if (VIEW === "leads") return editLead();
    if (VIEW === "clients") return UI.clientSeg === "jobs" ? editJob() : editClient();
    if (VIEW === "tasks") return editTask();
    if (VIEW === "money") return ({ invoices: () => editDoc(newDoc("invoice")), quotes: () => editDoc(newDoc("quote")), payments: () => editPayment(), expenses: () => editExpense() })[UI.moneySeg]();
    openSheet({
      title: "Add", body: `<div class="card list">${[["new-lead", "leads", "Lead", "A business you could sell to", "lilac"], ["new-client", "clients", "Client", "Someone you're working with", "sage"], ["new-job", "job", "Job", "A website you're building", "sky"], ["new-task", "bell", "Reminder", "Don't forget to…", "accent"], ["new-quote", "doc", "Quote", "Send a price", "butter"], ["new-invoice", "doc", "Invoice", "Get paid", "sky"], ["new-payment", "cash", "Money in", "A client paid you", "sage"], ["new-expense", "out", "Money out", "Something you paid for", "accent"]]
        .map(([a, ic, t, s, c]) => `<button class="row" data-act="${a}" data-sub="1"><span class="av p-${c}">${icon(ic, 'style="width:18px;height:18px"')}</span><span class="grow"><span class="t" style="display:block">${t}</span><span class="s" style="display:block">${s}</span></span></button>`).join("")}</div>`,
    });
  },
  "new-lead": () => editLead(), "new-client": () => editClient(), "new-job": () => editJob(), "new-task": () => editTask(),
  "new-quote": () => editDoc(newDoc("quote")), "new-invoice": () => editDoc(newDoc("invoice")), "new-payment": () => editPayment(), "new-expense": () => editExpense(),
  "lead": id => leadDetail(id), "client": id => clientDetail(id), "job": id => jobDetail(id), "doc": id => docDetail(id),
  "task": id => editTask({ ...get("tasks", id) }), "payment": id => editPayment({ ...get("payments", id) }), "expense": id => editExpense({ ...get("expenses", id) }),
  "edit-lead": id => editLead({ ...get("leads", id) }, r => refreshIfOpen("lead:" + r.id, () => leadDetail(r.id))),
  "edit-client": id => editClient({ ...get("clients", id) }), "edit-job": id => editJob({ ...get("jobs", id) }), "edit-doc": id => editDoc(JSON.parse(JSON.stringify(get("docs", id)))),
  "lead-prio": (id, el) => { const l = get("leads", id); upsert("leads", { ...l, priority: l.priority === el.dataset.p ? "" : el.dataset.p }); refreshTop(() => leadDetail(id)); },
  "lead-demo": (id, el) => {
    const l = get("leads", id), d = el.dataset.d;
    if ((l.demo || "") === d) return;
    upsert("leads", { ...l, demo: d, ...(d ? { [d === "made" ? "demoMadeAt" : "demoShownAt"]: Date.now() } : {}), log: [...(l.log || []), { ts: Date.now(), by: ME(), text: d === "made" ? "Made a demo website" : d === "shown" ? "Showed them the demo" : "Demo marked as not made" }] });
    refreshTop(() => leadDetail(id));
    if (d === "made" && !demoLink(get("leads", id))) toast("Add the demo's link under Designs so you can open it here");
  },
  "lead-demo-filter": () => { UI.leadDemo = !UI.leadDemo; render(); },
  "lead-move": (id, el) => { const l = get("leads", id); upsert("leads", { ...l, stage: el.dataset.stage, log: [...(l.log || []), { ts: Date.now(), by: ME(), text: `Moved to “${stageOf(el.dataset.stage).label}”` }] }); refreshTop(() => leadDetail(id)); if (el.dataset.stage === "won" && !l.clientId) toast("Nice! Tap “make them a client” when ready"); },
  "convert-lead": id => convertLead(id),
  "job-move": (id, el) => { const j = get("jobs", id); upsert("jobs", { ...j, status: el.dataset.stage }); refreshTop(() => jobDetail(id)); if (el.dataset.stage === "live") toast("Site is live 🎉 Don't forget the final invoice"); },
  "job-check": (id, el) => { const j = get("jobs", id), ck = (j.checklist || []).map(x => ({ ...x })); ck[+el.dataset.i].done = el.checked; upsert("jobs", { ...j, checklist: ck }); refreshTop(() => jobDetail(id)); },
  "job-uncheck-del": (id, el) => { const j = get("jobs", id), ck = (j.checklist || []).filter((_, i) => i !== +el.dataset.i); upsert("jobs", { ...j, checklist: ck }); refreshTop(() => jobDetail(id)); },
  "job-add-step": id => { const v = $("#newStep").value.trim(); if (!v) return; const j = get("jobs", id); upsert("jobs", { ...j, checklist: [...(j.checklist || []), { t: v, done: false }] }); refreshTop(() => jobDetail(id)); },
  "add-note": (id, el) => {
    const v = $("#newNote").value.trim(); if (!v) return;
    const coll = el.dataset.coll, r = get(coll, id);
    upsert(coll, { ...r, log: [...(r.log || []), { ts: Date.now(), by: ME(), text: v }] });
    refreshTop(() => ({ leads: leadDetail, clients: clientDetail, jobs: jobDetail })[coll](id));
  },
  "site-filter": id => { UI.siteFilter = id; render(); },
  "add-design": (id, el) => editDesign(el.dataset.coll, id),
  "edit-design": (id, el) => editDesign(el.dataset.coll, id, el.dataset.did),
  "new-task-for": id => editTask({ linkId: id, date: addDays(today(), 1) }),
  "new-job-for": id => editJob({ clientId: id }),
  "new-quote-for": id => editDoc(newDoc("quote", { clientId: id })),
  "new-invoice-for": id => editDoc(newDoc("invoice", { clientId: id })),
  "new-payment-for": id => editPayment({ clientId: id }),
  "quote-for-lead": id => { const l = get("leads", id); editDoc(newDoc("quote", l.clientId ? { clientId: l.clientId } : { leadId: id, items: [{ d: "Website design", q: 1, p: num(l.value) || "" }] })); },
  "quote-for-job": id => { const j = get("jobs", id); editDoc(newDoc("quote", { clientId: j.clientId, jobId: id, items: [{ d: j.title, q: 1, p: num(j.price) || "" }] })); },
  "invoice-for-job": id => {
    const j = get("jobs", id), q = S.docs.find(d => d.jobId === id && d.type === "quote" && d.status === "accepted");
    editDoc(newDoc("invoice", { clientId: j.clientId, jobId: id, items: q ? q.items.map(x => ({ ...x })) : [{ d: j.title, q: 1, p: num(j.price) || "" }] }));
  },
  "doc-sent": id => { const d = get("docs", id); upsert("docs", { ...d, status: "sent", sentOn: today() }); refreshTop(() => docDetail(id)); toast("Marked as sent"); },
  "pay-doc": id => { const d = get("docs", id); editPayment({ docId: id, clientId: d.clientId }); },
  "quote-accept": id => {
    const d = get("docs", id); upsert("docs", { ...d, status: "accepted" });
    if (d.leadId) { const l = get("leads", d.leadId); if (l && !l.clientId) { refreshTop(() => docDetail(id)); if (confirm(`${l.business} accepted! Make them a client now?`)) convertLead(l.id); return; } }
    refreshTop(() => docDetail(id)); toast("Quote accepted 🎉");
  },
  "quote-decline": id => { const d = get("docs", id); upsert("docs", { ...d, status: "declined" }); refreshTop(() => docDetail(id)); },
  "quote-to-inv": id => {
    const q = get("docs", id);
    if (!q.clientId) { toast("Make the lead a client first"); return; }
    const inv = newDoc("invoice", { clientId: q.clientId, jobId: q.jobId, items: q.items.filter(x => !x.opt && !(isMonthly(x) && q.firstFree !== false)).map(x => ({ ...x })), discount: q.discount, discountName: q.discountName || "", vat: q.vat, fromQuote: q.id });
    upsert("docs", { ...q, status: "invoiced" });
    upsert("docs", inv); closeSheet(); docDetail(inv.id); toast(`Invoice ${inv.number} created`);
  },
  "doc-print": id => printDoc(get("docs", id)),
  "doc-acct": id => accountSheet(id),
  "acct-print": id => { const d = get("docs", id); printHTML(accountHTML(d), `Account details - ${payRef(d)} - ${S.settings.bizName || "Domain Studios"}`); },
  "acct-wa": id => { const d = get("docs", id), c = get("clients", d.clientId) || (d.leadId && get("leads", d.leadId)) || {}; window.open(c.phone ? waLink(c.phone, acctMessage(d)) : "https://wa.me/?text=" + encodeURIComponent(acctMessage(d)), "_blank"); },
  "doc-wa": id => { const d = get("docs", id), c = get("clients", d.clientId) || (d.leadId && get("leads", d.leadId)) || {}; window.open(c.phone ? waLink(c.phone, docMessage(d)) : "https://wa.me/?text=" + encodeURIComponent(docMessage(d)), "_blank"); if (d.status === "draft") upsert("docs", { ...d, status: "sent", sentOn: today() }); },
  "doc-mail": id => { const d = get("docs", id), c = get("clients", d.clientId) || {}; location.href = `mailto:${encodeURIComponent(c.email || "")}?subject=${encodeURIComponent(`${d.type === "quote" ? "Quote" : "Invoice"} ${d.number} from ${S.settings.bizName}`)}&body=${encodeURIComponent(docMessage(d) + "\n\n(PDF attached)")}`; },
  "doc-dup": id => { const d = JSON.parse(JSON.stringify(get("docs", id))); for (const k of ["id", "createdAt", "updatedAt", "by", "sentOn", "fromQuote"]) delete d[k]; closeSheet(); editDoc({ ...newDoc(d.type), clientId: d.clientId, jobId: d.jobId, items: d.items, discount: d.discount, discountName: d.discountName || "", vat: d.vat, notes: d.notes, ...(d.type === "quote" ? { firstFree: d.firstFree } : {}) }); },
  "toggle-task": (id, el) => { const t = get("tasks", id); upsert("tasks", { ...t, done: el.checked, doneAt: el.checked ? Date.now() : null, snoozeUntil: el.checked ? null : t.snoozeUntil }); if (el.checked) toast("Done ✓"); const top = SHEETS[SHEETS.length - 1]; if (top && top.dataset.key) { const [k, kid] = top.dataset.key.split(":"); refreshTop(() => ({ lead: leadDetail, client: clientDetail })[k]?.(kid)); } },
  "pick-me": id => { CFG.me = id; saveCfg(); if (SHEETS.length) refreshTop(settingsSheet); render(); checkPush(); syncNow(true); },
  "push-on": () => turnOnPush(), "push-off": () => turnOffPush(), "push-test": () => sendTestPush(),
  "push-key": () => makeNotifyKey(), "push-worker": () => saveWorkerUrl(), "copy-worker": () => copyWorkerCode(),
  "logo-remove": () => { saveSettings({ logo: "" }); refreshTop(settingsSheet); },
  "copy-token": () => copyText(CFG.sync.token, "Token copied. Keep it private"), "copy-text": id => copyText(id),
  "theme": id => { CFG.theme = id; saveCfg(); applyTheme(); refreshTop(settingsSheet); },
  "save-settings": () => {
    const f = $("#setForm"), v = k => f.querySelector(`[name="${k}"]`).value;
    const people = v("people").split(",").map(s => s.trim()).filter(Boolean).slice(0, 2);
    const oldMe = ME();
    saveSettings({ bizName: v("bizName").trim(), bizTagline: v("bizTagline").trim(), bizPhone: v("bizPhone").trim(), bizEmail: v("bizEmail").trim(), bizAddress: v("bizAddress").trim(), bankHolder: v("bankHolder").trim(), bankName: v("bankName").trim(), bankType: v("bankType").trim(), bankAcc: v("bankAcc").trim(), bankBranch: v("bankBranch").trim(), bank: v("bank").trim(),
      invPrefix: v("invPrefix"), quotePrefix: v("quotePrefix"), terms: num(v("terms")) || 7, quoteValid: num(v("quoteValid")) || 14, vat: num(v("vat")), footer: v("footer").trim(),
      website: v("website").trim().replace(/^https?:\/\//, "").replace(/\/$/, ""), promises: v("promises").split("\n").map(s => s.trim()).filter(Boolean),
      quoteGlossary: v("quoteGlossary").split("\n").map(s => s.trim()).filter(Boolean), quoteTerms: v("quoteTerms").split("\n").map(s => s.trim()).filter(Boolean),
      discountName: v("discountName").trim(), festive: v("festive"),
      people: people.length === 2 ? people : S.settings.people, checklist: v("checklist").split("\n").map(s => s.trim()).filter(Boolean) });
    if (!S.settings.people.includes(oldMe)) { CFG.me = S.settings.people[0]; saveCfg(); }
    toast("Details saved"); refreshTop(settingsSheet);
  },
  "connect": async () => {
    const owner = $('[name="s_owner"]').value.trim(), repo = $('[name="s_repo"]').value.trim(), token = $('[name="s_token"]').value.trim();
    if (!owner || !repo || !token) { toast("Fill in all three boxes"); return; }
    CFG.sync = { owner, repo, token, path: "studio-data.json" }; saveCfg();
    toast("Connecting…"); await syncNow(true);
    if (SYNC.state === "error") { const m = SYNC.msg; delete CFG.sync; saveCfg(); setSync("off"); toast(m); return; }
    toast("Connected! Now send the invite link"); refreshTop(settingsSheet); render();
  },
  "join-paste": () => {
    const v = ($("#joinLink") || {}).value || "", m = v.match(/#join=([^&\s]+)/);
    if (!m || !joinFromCode(m[1])) { toast("That doesn't look like an invite link"); return; }
    toast("Linked! Now pick who you are"); render(); syncNow(true);
  },
  "sync-now": () => { SYNC.manual = true; syncNow().then(() => { if (SHEETS.length) refreshTop(settingsSheet); }); },
  "invite": async () => {
    const code = b64enc(JSON.stringify({ o: CFG.sync.owner, r: CFG.sync.repo, t: CFG.sync.token }));
    const link = location.origin + location.pathname + "#join=" + code;
    const text = `Open this on your phone to join our Studio app:\n${link}`;
    if (navigator.share) { try { await navigator.share({ title: "Studio invite", text }); return; } catch {} }
    try { await navigator.clipboard.writeText(link); toast("Invite link copied — send it privately"); } catch { prompt("Copy this invite link:", link); }
  },
  "unlink": () => { if (!confirm("Stop sharing on this device? Your data stays here, it just won't sync any more.")) return; delete CFG.sync; saveCfg(); setSync("off"); refreshTop(settingsSheet); render(); },
  "export": () => download(`studio-backup-${today()}.json`, JSON.stringify(canon(S), null, 1)),
  "export-csv": () => {
    const rows = [["Date", "Type", "Description", "Client", "Category / method", "Amount"]];
    for (const p of S.payments) rows.push([p.date, "Money in", p.note || (get("docs", p.docId) || {}).number || "", p.clientId ? clientName(p.clientId) : "", p.method || "", num(p.amount).toFixed(2)]);
    for (const e of S.expenses) rows.push([e.date, "Money out", e.desc, e.clientId ? clientName(e.clientId) : "", e.cat || "", (-num(e.amount)).toFixed(2)]);
    rows.splice(1, rows.length, ...rows.slice(1).sort((a, b) => (a[0] < b[0] ? -1 : 1)));
    download(`studio-money-${today()}.csv`, rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n"), "text/csv");
  },
};
document.addEventListener("change", e => {
  if (e.target.id === "leadSort") { UI.leadSort = e.target.value; try { localStorage.setItem("studio_leadsort", UI.leadSort); } catch {} render(); }
});
document.addEventListener("click", e => {
  const el = e.target.closest("[data-act]"); if (!el) return;
  const act = el.dataset.act, fn = ACT[act]; if (!fn) return;
  if (el.tagName === "INPUT" && el.type === "checkbox") e.stopPropagation();
  else e.preventDefault();
  // from the "Add" menu: close it first, then open the form
  if (el.dataset.sub) closeSheet();
  // don't trigger the row underneath when ticking a checkbox inside it
  if (act === "task" && e.target.closest('input[type="checkbox"]')) return;
  fn(el.dataset.id, el);
});
document.addEventListener("input", e => {
  if (e.target.id === "q") { UI.q = e.target.value; $("#qres").innerHTML = searchResults(); }
});

/* ---------- Start ---------- */
function joinFromCode(code) {
  try {
    const j = JSON.parse(b64dec(decodeURIComponent(code)));
    if (!j.o || !j.r || !j.t) return false;
    CFG.sync = { owner: j.o, repo: j.r, token: j.t, path: "studio-data.json" }; saveCfg();
    SYNC.state = "idle"; return true;
  } catch { return false; }
}
(function start() {
  const m = location.hash.match(/#join=([^&]+)/);
  if (m) {
    if (!joinFromCode(m[1])) alert("That invite link looks broken. Ask for a new one.");
    history.replaceState(null, "", location.pathname);
  }
  // Opened by tapping a notification
  const tk = location.hash.match(/#task=([^&]+)/);
  if (tk) history.replaceState(null, "", location.pathname);
  applyTheme(); render();
  shareWithWorker();
  const ready = CFG.sync ? syncNow(true) : Promise.resolve();
  if (tk) ready.finally(() => { const t = get("tasks", tk[1]); if (t && CFG.me) editTask({ ...t }); });
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
  ready.finally(checkPush);
  // One-time: add the "switching providers" term to terms that were already saved
  ready.finally(() => {
    const st = S.settings, terms = st.quoteTerms || [];
    if (st.switchTerm || !CFG.me) return;
    if (terms.some(t => /switch you over/i.test(t))) { saveSettings({ switchTerm: 1 }); return; }
    const at = terms.findIndex(t => /POPIA/i.test(t));
    const next = at < 0 ? [...terms, SWITCH_TERM] : [...terms.slice(0, at), SWITCH_TERM, ...terms.slice(at)];
    saveSettings({ quoteTerms: next, switchTerm: 1 });
  });
})();

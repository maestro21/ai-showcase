"use strict";
// Riga galleries, the public static version: it reads manifest.json next to it and needs no server.
// The state of the page lives in the address (#gallery=maps&district=centre), so a view can be linked and Back works.
const GALLERIES = ["originals", "maps", "restored", "video"], FILTERS = ["district", "period", "type", "access", "topic", "place", "rights"];
const $ = id => document.getElementById(id);
let data = null, words = {}, lang = "en", byId = new Map(), opened = null;

const el = (tag, props = {}, ...kids) => { const node = Object.assign(document.createElement(tag), props); node.append(...kids.filter(k => k !== null && k !== undefined && k !== "")); return node; };
const t = (key, values = {}) => (words[key] ?? key).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
const plural = (key, n) => t(`${key}.${new Intl.PluralRules(lang).select(n)}`, { n });
const state = () => new URLSearchParams(location.hash.slice(1));
const title = r => r.title[lang] || r.title.en || "";
const values = (r, field) => field === "period" ? (r.periods.length ? r.periods : ["unknown"]) : [r[field] || "unknown"];

function label(field, value) {
  if (value === "unknown") return t("unknown");
  if (field === "district") return data.districts[value]?.[lang] ?? value;
  if (field === "place") return data.places[value]?.[lang] ?? value;
  return t(`${field}.${value}`);
}

function go(changes, replace = false) {
  const next = state();
  for (const [key, value] of Object.entries(changes)) value ? next.set(key, value) : next.delete(key);
  const address = `#${next}`;
  if (replace) { history.replaceState(null, "", address); draw(); } else location.hash = address;
}

// All records, or only those ready for publishing. The choice stays in this browser. A mark of readiness never hides a record by itself.
let onlyReady = false; try { onlyReady = localStorage.getItem("riga-galleries-ready") === "yes"; } catch { /* private window */ }
function drawReady() {
  $("ready").setAttribute("aria-label", t("ready.label"));
  $("ready").replaceChildren(...[[false, "ready.all"], [true, "ready.only"]].map(([value, key]) => { const b = el("button", { type: "button", id: value ? "ready-only" : "ready-all", className: value === onlyReady ? "on" : "", textContent: t(key), onclick: () => { onlyReady = value; try { localStorage.setItem("riga-galleries-ready", value ? "yes" : "no"); } catch { /* private window */ } draw(); $(b.id).focus(); } }); b.setAttribute("aria-pressed", value === onlyReady); return b; }));
}
function test(r) { return r.ready ? null : el("div", { className: "test" }, el("b", { textContent: t(r.access === "link" ? "linkOnly" : "testMark") }), ` ${t(`reason.${r.reason}`)}`); }

function matches(r, s, skip) {
  if (onlyReady && !r.ready) return false;
  if (r.gallery !== s.get("gallery")) return false;
  for (const field of FILTERS) if (field !== skip && s.get(field) && !values(r, field).includes(s.get(field))) return false;
  const from = Number(s.get("from")), to = Number(s.get("to"));
  if (skip !== "years" && (from || to)) {
    if (r.from === null && r.to === null) return false;
    if (from && r.to !== null && r.to < from || to && r.from !== null && r.from > to) return false;
    if (from && r.to === null || to && r.from === null && r.to > to) return false;
  }
  const query = (s.get("q") || "").toLowerCase().trim();
  if (!query) return true;
  const text = [r.title.en, r.title.ru, r.year.en, r.year.ru, r.author?.en, r.author?.ru, r.text?.en, r.text?.ru, r.host.en, r.host.ru, r.place && data.places[r.place].en, r.place && data.places[r.place].ru, r.district && label("district", r.district)].join(" ").toLowerCase();
  return query.split(/\s+/).every(word => text.includes(word));
}

const periodRank = r => r.periods.length ? data.period_ids.indexOf(r.periods[0]) : 99;
const yearRank = r => r.from ?? r.to ?? 9999;
const names = (a, b) => title(a).localeCompare(title(b), lang);
const last = (a, b, field) => (a[field] ? 0 : 1) - (b[field] ? 0 : 1) || label(field, a[field] || "unknown").localeCompare(label(field, b[field] || "unknown"), lang);
const pictured = r => data.records.some(x => x.gallery === r.gallery && x.access === "file" && x.district === r.district);
const SORTS = {
  // Districts with pictures come first, then those with links only.
  district: (a, b) => pictured(b) - pictured(a) || last(a, b, "district") || (a.access === "link") - (b.access === "link") || periodRank(a) - periodRank(b) || last(a, b, "type") || yearRank(a) - yearRank(b) || names(a, b),
  oldest: (a, b) => yearRank(a) - yearRank(b) || names(a, b),
  newest: (a, b) => (b.to ?? b.from ?? -1) - (a.to ?? a.from ?? -1) || names(a, b),
  title: names,
};

function select(field, s, options) {
  const box = el("select", { id: `f-${field}` });
  box.append(el("option", { value: "", textContent: t("any") }), ...options.map(([value, text]) => el("option", { value, textContent: text })));
  box.value = s.get(field) || "";
  box.className = box.value ? "on" : "";
  box.onchange = () => go({ [field]: box.value });
  return el("label", {}, t(`field.${field}`), box);
}

function drawFilters(s) {
  const focused = document.activeElement?.id, caret = document.activeElement?.selectionStart, parts = [];
  for (const field of FILTERS) {
    const counts = new Map();
    for (const r of data.records) if (matches(r, s, field)) for (const v of values(r, field)) counts.set(v, (counts.get(v) || 0) + 1);
    if (s.get(field) && !counts.has(s.get(field))) counts.set(s.get(field), 0);
    const order = field === "period" ? (a, b) => data.period_ids.indexOf(a) - data.period_ids.indexOf(b) : (a, b) => label(field, a).localeCompare(label(field, b), lang);
    const keys = [...counts.keys()].sort((a, b) => (a === "unknown") - (b === "unknown") || order(a, b));
    parts.push(select(field, s, keys.map(k => [k, `${label(field, k)} (${counts.get(k)})`])));
  }
  const year = key => { const box = el("input", { id: `f-${key}`, type: "number", min: 1200, max: 2100, placeholder: t(key), value: s.get(key) || "", className: s.get(key) ? "on" : "" }); box.setAttribute("aria-label", `${t("field.year")}: ${t(key)}`); box.onchange = () => go({ [key]: box.value }); return box; };
  parts.push(el("label", {}, t("field.year"), el("span", { className: "years" }, year("from"), year("to"))));
  const search = el("input", { id: "f-q", type: "search", value: s.get("q") || "", autocomplete: "off", placeholder: t("searchHint") });
  search.oninput = () => go({ q: search.value }, true);
  parts.push(el("label", {}, t("search"), search));
  $("filters").replaceChildren(...parts);
  if (focused?.startsWith("f-") && $(focused)) { $(focused).focus(); if (focused === "f-q") $(focused).setSelectionRange(caret, caret); }
}

function picture(r, big = false) {
  if (r.access === "link") return el("span", { className: "placeholder" }, t("linkOnly"), el("small", { textContent: r.host[lang] }));
  if (r.video && big) return el("video", { src: r.file, poster: r.view, preload: "metadata", muted: true, playsInline: true, controls: true, loop: true });
  return el("img", { src: big || r.ai ? r.view : r.thumb, alt: title(r), loading: big ? "eager" : "lazy", className: r.gallery === "maps" ? "contain" : "" });
}

const pill = (text, tone = "") => el("span", { className: `pill ${tone}`, textContent: text, title: text });
const open = r => go({ show: r.id });
const sourceLink = r => el("a", { href: r.source, target: "_blank", rel: "noopener", textContent: r.host[lang] });

function card(r) {
  const root = byId.get(r.root), show = el("button", { className: "image-open", type: "button", onclick: () => open(r) }, picture(r));
  show.setAttribute("aria-label", title(r));
  const box = el("div", { className: "media-box" }, show);
  if (r.video) box.append(el("span", { className: "play", textContent: `▶ ${t("play")}` }));
  return el("article", { className: "card" }, box, el("div", { className: "body" },
    r.ai ? el("div", { className: "mark-line" }, el("span", { className: "badge-ai", textContent: t("aiMark") })) : null,
    el("div", { className: "meta-line" }, el("span", { textContent: label("type", r.type) }), el("span", { textContent: r.year[lang] })),
    el("button", { className: "card-title", type: "button", textContent: title(r), onclick: () => open(r) }),
    el("p", { className: "about", textContent: r.text?.[lang] || "" }),
    el("div", { className: "sub", textContent: r.district ? `${t("field.district")}: ${label("district", r.district)}` : "" }),
    r.access === "link" ? null : el("div", { className: "sub credit" }, `${r.author[lang]} · ${t("publicDomain")} · `, sourceLink(r)),
    test(r),
    r.access === "link" ? el("div", { className: "links" }, el("a", { className: "primary", href: r.source, target: "_blank", rel: "noopener", textContent: t("openSource") })) : root ? el("div", { className: "links" }, el("button", { className: "primary", type: "button", textContent: t("compare"), onclick: () => go({ show: r.id, with: "original" }) })) : r.children.length ? el("div", { className: "links" }, el("button", { className: "linkish", type: "button", textContent: t("seeAi"), onclick: () => open(byId.get(r.children[0])) })) : null));
}

function side(r, caption) {
  const line = el("figcaption", {}, r.ai ? el("span", { className: "badge-ai", textContent: t("aiMark") }) : null, el("b", { textContent: caption }), ` · ${r.year[lang]} · `, el("a", { href: r.file, target: "_blank", rel: "noopener", textContent: `${t(r.reduced ? "openReduced" : "openFile")}${r.size ? ` (${r.size.join(" × ")})` : ""}` }));
  return el("figure", {}, el("div", { className: "frame" }, picture(r, true)), line);
}

// Links that show why the district is set.
function proofOf(r, fact) {
  const proof = r.districtEvidence;
  if (proof) { const line = el("span", {}, `${proof[lang]}. ${t(`confidence.${proof.confidence}`)}.`); proof.links.forEach((link, i) => line.append(" ", el("a", { href: link, target: "_blank", rel: "noopener", textContent: `${t("evidenceLink")} ${i + 1}` }))); fact("field.evidence", line); }
}

function drawDetail(r) {
  const root = byId.get(r.root), both = root && state().get("with") === "original";
  if (r.access === "link") {
    const facts = el("dl"), fact = (key, value) => facts.append(el("dt", { textContent: t(key) }), el("dd", {}, value));
    fact("field.date", r.year[lang]); fact("field.district", label("district", r.district || "unknown")); proofOf(r, fact); fact("field.type", label("type", r.type)); fact("field.source", sourceLink(r));
    $("body").replaceChildren(el("div", { className: "facts" }, el("h2", { id: "detailTitle", textContent: title(r) }), test(r), el("a", { className: "primary", href: r.source, target: "_blank", rel: "noopener", textContent: t("openSource") }), facts));
    return;
  }
  const pair = el("div", { className: both ? "pair" : "pair one" }, both ? side(root, t("original")) : null, side(r, t(`one.${r.gallery}`)));
  const facts = el("dl"), fact = (key, value) => facts.append(el("dt", { textContent: t(key) }), el("dd", {}, value));
  fact("field.date", r.year[lang]); fact("field.period", values(r, "period").map(p => label("period", p)).join(" / ")); fact("field.district", label("district", r.district || "unknown")); proofOf(r, fact);
  fact("field.place", label("place", r.place || "unknown"));
  fact("field.type", label("type", r.type)); fact("field.author", r.author[lang]);
  fact("field.rights", `${t("publicDomain")} (${r.host[lang]}: ${r.license})${r.ai ? `. ${t("rightsOfOriginal")}` : ""}`); if (r.ai) fact("field.method", r.method);
  fact("field.source", sourceLink(r));
  const other = root ? el("button", { className: "primary", type: "button", id: "compare", textContent: t(both ? "hideOriginal" : "compare"), onclick: () => { go({ with: both ? "" : "original" }, true); $("compare")?.focus(); } }) : r.children.length ? el("div", { className: "versions" }, ...r.children.map(id => el("button", { className: "ghost", type: "button", textContent: `${t("ai")} · ${title(byId.get(id))}`, onclick: () => go({ show: id, with: "original" }, true) }))) : null;
  $("body").replaceChildren(pair, el("div", { className: "facts" }, other, r.ai ? el("div", { className: "warn", textContent: t(r.gallery === "video" ? "aiVideo" : "aiPhoto") }) : null, el("h2", { id: "detailTitle", textContent: title(r) }), el("p", { textContent: r.text[lang] }), r.invented ? el("p", { className: "invented" }, el("b", { textContent: `${t("invented")}: ` }), r.invented[lang]) : null, test(r), facts));
}

const files = g => data.records.filter(r => r.gallery === g && r.access === "file" && (!onlyReady || r.ready));
const links = g => data.records.filter(r => r.gallery === g && r.access === "link" && !onlyReady).length;

function drawHome() {
  $("tiles").replaceChildren(...GALLERIES.map(g => {
    const own = files(g), linked = links(g), cover = [...own].sort((a, b) => b.ready - a.ready || (b.size?.[0] || 0) - (a.size?.[0] || 0))[0];
    return el("a", { className: "tile", href: `#gallery=${g}` }, el("span", { className: "pic" }, cover ? picture(cover) : el("span", { className: "placeholder", textContent: "—" }), cover?.ai ? el("span", { className: "badge-ai", textContent: t("ai") }) : null), el("span", { className: "text" }, el("strong", { textContent: t(`gallery.${g}`) }), el("b", { textContent: plural("fileCount", own.length) }), el("small", { textContent: linked ? plural("linkCount", linked) : own.length ? "" : t(onlyReady ? "noReady" : "noRights") })));
  }));
  $("hidden").textContent = plural("hidden", data.hidden);
}

function draw() {
  if (!data) return;
  const s = state(), gallery = GALLERIES.includes(s.get("gallery")) ? s.get("gallery") : null, counts = g => files(g).length + links(g);
  document.documentElement.lang = lang; document.title = gallery ? `${t(`gallery.${gallery}`)} · ${t("riga")}` : t("title");
  for (const node of document.querySelectorAll("[data-i]")) node.textContent = t(node.dataset.i);
  $("lang").textContent = t("otherLanguage"); $("close").setAttribute("aria-label", t("close")); $("crumb").textContent = gallery ? `${t("riga")} / ${t(`gallery.${gallery}`)}` : t("riga");
  $("nav").replaceChildren(...[null, ...GALLERIES].map(g => { const b = el("button", { type: "button", className: g === gallery ? "active" : "", onclick: () => { location.hash = g ? `gallery=${g}` : ""; } }, el("span", { textContent: t(g ? `gallery.${g}` : "all") }), g ? el("span", { className: "nav-count", textContent: counts(g) }) : null); if (g === gallery) b.setAttribute("aria-current", "page"); return b; }));
  $("updated").textContent = t("updated", { date: new Date(`${data.updated}T12:00:00`).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" }) });
  drawReady(); $("home").hidden = !!gallery; $("gallery").hidden = !gallery;
  if (!gallery) drawHome();
  else {
    $("heading").textContent = t(`gallery.${gallery}`); $("lead").textContent = t(`lead.${gallery}`);
    drawFilters(s);
    for (const id of ["filters", "more", "tools"]) $(id).hidden = !counts(gallery);
    $("gallery").className = gallery;
    const sort = SORTS[s.get("sort")] ? s.get("sort") : "district";
    $("sort").replaceChildren(...Object.keys(SORTS).map(k => el("option", { value: k, textContent: t(`sort.${k}`) }))); $("sort").value = sort;
    const found = data.records.filter(r => matches(r, s)).sort(SORTS[sort]), cards = [];
    const grouped = sort === "district" && found.some(r => r.district);
    let group = null, box = null;
    for (const r of found) {
      if (grouped && (r.district || "unknown") !== group) { group = r.district || "unknown"; box = el("section", { className: "group-box" }, el("h2", { className: "group" }, group === "unknown" ? t("districtUnknown") : label("district", group), el("small", { textContent: found.filter(x => (x.district || "unknown") === group).length }))); cards.push(box); }
      if (box) box.append(card(r)); else cards.push(card(r));
    }
    $("grid").className = grouped ? "grouped" : "grid";
    $("grid").replaceChildren(...(cards.length ? cards : [el("div", { className: "empty", textContent: t(counts(gallery) ? "empty" : onlyReady ? "noReady" : "noRights") })]));
    $("count").textContent = plural("shown", found.length);
  }
  document.body.dataset.ready = "true";
  const shown = byId.get(s.get("show"));
  if (shown && opened !== `${shown.id}${lang}${s.get("with")}`) { drawDetail(shown); opened = `${shown.id}${lang}${s.get("with")}`; if (!$("detail").open) $("detail").showModal(); $("detail").scrollTop = 0; }
  if (!shown && $("detail").open) $("detail").close();
}

async function language(next) {
  const answer = await fetch(`i18n/${next}.json`); if (!answer.ok) throw new Error(`language ${next}: ${answer.status}`);
  words = await answer.json(); lang = next; draw();
}

$("lang").onclick = async () => { await language(lang === "en" ? "ru" : "en"); try { localStorage.setItem("riga-galleries-language", lang); } catch { /* private window */ } };
$("more").onclick = () => { $("more").setAttribute("aria-expanded", $("filters").classList.toggle("all")); };
$("sort").onchange = () => go({ sort: $("sort").value === "district" ? "" : $("sort").value });
$("clear").onclick = () => { location.hash = `gallery=${state().get("gallery")}`; };
$("close").onclick = () => $("detail").close();
$("detail").onclose = () => { opened = null; $("body").replaceChildren(); if (state().get("show")) go({ show: "", with: "" }, true); };
$("detail").onclick = event => { if (event.target === $("detail")) $("detail").close(); };
addEventListener("hashchange", () => { draw(); if (!state().get("show")) scrollTo(0, 0); });
(async () => {
  try {
    let saved = null; try { saved = localStorage.getItem("riga-galleries-language"); } catch { /* private window */ }
    // index.ru.html is always Russian. Otherwise the choice of the visitor wins, then the language of the browser.
    const answer = await fetch("manifest.json", { cache: "no-cache" }); if (!answer.ok) throw new Error(answer.status);
    data = await answer.json(); byId = new Map(data.records.map(r => [r.id, r]));
    for (const r of data.records) r.children = data.records.filter(x => x.root === r.id).sort((a, b) => b.ready - a.ready).map(x => x.id);
    await language(document.documentElement.dataset.language || (["en", "ru"].includes(saved) ? saved : navigator.language.toLowerCase().startsWith("ru") ? "ru" : "en"));
  } catch { $("problem").hidden = false; $("problem").textContent = "The galleries did not load. Reload the page. / Галереи не загрузились. Обновите страницу."; }
})();

// 彌撒 — Mass builder for OBLATIO.
// Picks the day's Mass from the liturgical calendar (via liturgy.js dayInfo) and assembles
// the Order of Mass with the chosen texts into one continuous text, from the entrance antiphon to the dismissal.
// Since v57 (2026-12-01) the Order of Mass, prefaces and Eucharistic Prayers I–IV are those of the Taiwan 感恩祭典 (vol. 1, 1982),
// with their rubrics; the propers and readings stay HK (DLC). EP V a–d are the HK texts. ordo_hk is kept for 聖事禮典.
import { WD } from './calendar.js';

let M = null;
export async function loadMissal(base = 'data/') {
  if (!M) M = await (await fetch(base + 'missal.json')).json();
  return M;
}
export const missalLoaded = () => !!M;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const arr = (x) => (Array.isArray(x) ? x : x ? [x] : []);
const clone = (o) => JSON.parse(JSON.stringify(o));

// ---------- choosing the formulary ----------
function seasonVariant(T) { return T.season === 'lent' ? 'L' : T.season === 'easter' ? 'E' : 'O'; }
function saintMasses(id, T) {
  const s = M.s[id]; if (!s) return [];
  if (s.masses) return s.masses;
  const v = s[seasonVariant(T)] || s.O || s.L || s.E;
  return v ? [v] : [];
}
/** the weekday (temporal) formulary for a calendar key, with shared weekday propers filled in */
function temporalMass(T) {
  const k = T.key;
  let f = M.t[k];
  if (Array.isArray(f)) return f;
  f = f ? clone(f) : null;
  let w = null, m;
  if ((m = k.match(/^ot(\d+)-[1-6]$/))) w = M.w['otw' + m[1]];
  if (k.match(/^jan\d+$/)) w = M.w['preep-' + T.wd];
  if (w) {
    f = f || { title: T.title, readings: [] };
    for (const p of ['entrance', 'collect', 'offerings', 'communion', 'postcommunion', 'preface']) if (!(f[p] && (f[p].length || f[p].name))) f[p] = w[p];
  }
  if (f) f.title = T.title;
  return f ? [f] : [];
}
/** a memorial: the weekday Mass with the saint's proper parts; readings of the weekday, the saint's as an alternative */
function memorialMass(base, saint, title) {
  const f = clone(base || { readings: [] });
  f.title = title;
  for (const p of ['entrance', 'collect', 'offerings', 'communion', 'postcommunion']) if (saint[p] && saint[p].length) f[p] = saint[p];
  if (saint.preface && (saint.preface.lines.length || saint.preface.name)) f.preface = saint.preface;
  f.readingSets = [{ label: '平日讀經', items: (base && base.readings) || [] }];
  if (saint.readings && saint.readings.length) {
    const s = { label: '聖人讀經', items: saint.readings };
    const weekdayFirst = (saint.note || []).some((n) => /首選：平日|一般選用平日/.test(n)) || !(base && base.readings && base.readings.length);
    if (weekdayFirst && base && base.readings && base.readings.length) f.readingSets.push(s); else f.readingSets.unshift(s);
  }
  f.gloria = false; f.creed = false; f.memorial = true; f.saintNote = saint.note;
  return f;
}

/** All the Masses one may say on this day: [{id, label, f}] — the first is the default. */
export function massesFor(info, choiceId) {
  const L = info.L, T = L.temporal, p = L.primary;
  const out = [];
  const add = (id, label, f, extra = {}) => f && out.push({ id, label, f, ...extra });
  if (M.special[T.key] && p.source !== 'santoral') {
    add('special', M.special[T.key].title, { ...M.special[T.key], special: true });
    return { list: out, more: [] };
  }
  const opt = choiceId && L.options.find((o) => o.id === choiceId);
  if (opt) {                                     // optional memorial chosen by the user
    const base = temporalMass(T)[0];
    const sm = saintMasses(opt.id, T)[0];
    if (sm) add(opt.id, opt.title, memorialMass(base, sm, opt.title + (opt.commemoration ? '（紀念）' : '（自由紀念）')));
  }
  if (p.source === 'santoral' && ['solemnity', 'feast', 'allsouls'].includes(p.rank)) {
    const ms = saintMasses(p.id, T);
    ms.forEach((f, i) => add(p.id + ':' + i, (f.label || '') || p.title, { ...f, rank: p.rank, title: f.title || p.title }));
  } else if (p.source === 'santoral' || p.source === 'movable') {
    const base = temporalMass(p.source === 'movable' ? { ...T, key: L.base ? L.base.key : T.key } : T)[0];
    const sm = p.source === 'movable' ? arr(M.t[p.key])[0] : saintMasses(p.id, T)[0];
    if (sm) add(p.id || p.key, p.title, memorialMass(base, sm, p.title));
    else add(T.key, T.title, base);
  }
  if (!out.length || p.source === 'temporal') {
    temporalMass(p.source === 'temporal' ? p : T).forEach((f, i) => add(T.key + ':' + i, f.label || T.title, { ...f, rank: p.rank }));
  }
  // vigil Masses go after the day Mass in the list; the day Mass is the default
  const day = out.findIndex((o) => /當日/.test(o.f.label || ''));
  if (day > 0) out.unshift(out.splice(day, 1)[0]);
  // Masses that may be said on other days: All Souls (for the dead), Lunar New Year, Mission Sunday
  const more = [];
  (M.s['1102'] && M.s['1102'].masses || []).forEach((f, i) => more.push({ id: 'dead:' + i, label: '追思已亡（' + f.label + '）', f: { ...f, title: '追思已亡諸信者　' + f.label } }));
  M.extra.forEach((f) => more.push({ id: 'x:' + f.id, label: f.title, f, group: '其他' }));
  more.forEach((m) => { if (!m.group) m.group = '追思已亡'; });
  for (const g of (M.votive && M.votive.groups) || []) for (const it of g.items) more.push({ id: 'v:' + it.id, label: it.title, f: it.f, group: g.title });
  return { list: out, more };
}

// ---------- default choices ----------
const PF = () => M.ordo.prefaces;
function pfIndex(rx) { return PF().findIndex((p) => rx.test(p.title)); }
function pfAll(rx) { return PF().map((p, i) => [p, i]).filter(([p]) => rx.test(p.title)).map(([, i]) => i); }
// preface titles of the Taiwan 感恩祭典 (2026-12-01): a formulary's preface name (HK propers) → the common prefaces it means
const TW_COMMON = /^(宗徒|童貞榮福瑪利亞|榮福瑪利亞|貞女及會士|天使|牧者聖人|聖人通用|殉道聖人|四旬期)頌謝詞|逾越奧蹟|母親身分/;
const PF_RULES = [
  [/逾越奧蹟/, /^復活期頌謝詞（一）/], [/母親身分/, /^聖母頌謝詞（一）/],
  [/將臨期.*（一）/, /^將臨期頌謝詞（一）/], [/將臨期.*（二）/, /^將臨期頌謝詞（二）/], [/將臨/, /^將臨期/],
  [/主顯/, /^主顯節/], [/聖誕|耶誕/, /^聖誕節頌謝詞/],
  [/四旬期.*（一）/, /^四旬期頌謝詞（一）/], [/四旬期.*（二）/, /^四旬期頌謝詞（二）/], [/四旬期.*（三）/, /^四旬期頌謝詞（三）/], [/四旬期.*（四）/, /^四旬期頌謝詞（四）/], [/四旬/, /^四旬期/],
  [/受難.*（二）/, /^主受難頌謝詞（二）/], [/十字/, /^聖十字架/], [/受難/, /^主受難/], [/升天.*（二）/, /^基督升天頌謝詞（二）/], [/升天/, /^基督升天/],
  [/復活期.*（([一二三四五])）/, /^復活期/], [/復活/, /^復活期/],
  [/聖體.*（二）/, /^聖體頌謝詞（二）/], [/聖體/, /^聖體/], [/聖心/, /^耶穌聖心/], [/五旬節/, /^五旬節主日/], [/^聖神頌謝詞|聖神降臨/, /^聖神頌謝詞/], [/重陽/, /^重陽節/], [/君王/, /^耶穌君王/], [/^聖三|至聖聖三/, /^聖三節/],
  [/聖母.*（三）|教會之母/, /^聖母頌謝詞（三）/], [/聖母.*（二）/, /^聖母頌謝詞（二）/], [/聖母|瑪利亞/, /^聖母/], [/若瑟/, /^聖若瑟/],
  [/天使/, /^天使/], [/宗徒.*（二）/, /^宗徒頌謝詞（二）/], [/宗徒/, /^宗徒/], [/殉道/, /^殉道聖人/], [/牧者/, /^牧者聖人/], [/貞女|會士/, /^貞女及會士/], [/聖人/, /^聖人通用/],
  [/追思|亡者/, /^追思亡者/], [/常年(期)?主日|常年期頌謝詞/, /^常年主日/], [/常年|平日|通用/, /^(通用|常年主日)/], [/合一/, /^常年主日頌謝詞（八）/],
];
function seasonPrefaces(T, f, dateStr) {
  const s = T.season, k = T.key;
  if (s === 'adv') return pfAll(Number(dateStr.slice(8)) >= 17 && dateStr.slice(5, 7) === '12' ? /^將臨期頌謝詞（二）/ : /^將臨期/);
  if (k === 'epiphany') return pfAll(/^主顯節/);
  if (s === 'xmas') return pfAll(/^聖誕節頌謝詞/);
  if (/^holy-|^palm/.test(k) || (s === 'lent' && T.week === 5)) return [...pfAll(/^主受難/), ...pfAll(/^四旬期/)];
  if (s === 'lent') return pfAll(/^四旬期/);
  if (k === 'ascension' || (s === 'easter' && T.week >= 6 && T.key !== 'pentecost')) return [...pfAll(/^基督升天/), ...pfAll(/^復活期/)];
  if (s === 'easter') return pfAll(/^復活期/);
  if (T.wd === 0) { const all = pfAll(/^常年主日頌謝詞/); const n = ((T.week || 1) - 1) % all.length; return [...all.slice(n), ...all.slice(0, n)]; }
  return [...pfAll(/^通用頌謝詞/), ...pfAll(/^常年主日頌謝詞/)];
}
function saintPrefaces(title) {
  const r = [];
  if (/聖母|瑪利亞/.test(title)) r.push(...pfAll(/^聖母/));
  if (/宗徒/.test(title)) r.push(...pfAll(/^宗徒/));
  if (/殉道/.test(title)) r.push(...pfAll(/^殉道聖人/));
  if (/主教|司鐸|教宗|執事/.test(title)) r.push(...pfAll(/^牧者聖人/));
  if (/貞女|會士|院長|修女|隱修/.test(title)) r.push(...pfAll(/^貞女及會士/));
  if (/若瑟/.test(title)) r.push(...pfAll(/^聖若瑟/));
  if (/天使|彌額爾|加俾額爾|辣法耳/.test(title)) r.push(...pfAll(/^天使/));
  r.push(...pfAll(/^聖人通用/));
  return r;
}
/** preface candidates: proper text first ('p'), then by the formulary's preface name, the saint, the season */
export function prefaceChoices(f, T, dateStr) {
  const c = [];
  const name = f.preface ? f.preface.name : '';
  // a printed preface that is one of the common prefaces (HK text) gives way to the Taiwan common preface
  const common = TW_COMMON.test(name);
  if (f.preface && f.preface.lines && f.preface.lines.length && !common) c.push('p');
  const genericOT = /^(當用)?常年期(主日)?頌謝詞$|^常年主日頌謝詞$/.test(name) && T.season === 'ot';
  if (name && !genericOT) for (const [a, b] of PF_RULES) if (a.test(name)) {
    let l = pfAll(b); const n = name.match(/（([一二三四五六七八])(?:）|$)/);
    if (n) { const i = l.findIndex((x) => M.ordo.prefaces[x].title.includes('（' + n[1] + '）')); if (i > 0) l = [l[i], ...l.slice(0, i), ...l.slice(i + 1)]; }
    c.push(...l); break;
  }
  if (f.memorial || /聖|殉道/.test(f.title || '') && !f.preface) c.push(...saintPrefaces(f.title || ''));
  if (/追思|亡者|殯葬|週年彌撒/.test(f.title || '')) c.unshift(...pfAll(/^追思亡者/));
  if (f.votive && /聖母/.test(f.title || '')) c.push(...pfAll(/^聖母/));
  if (f.votive && /殉道/.test(f.title || '')) c.push(...pfAll(/^殉道聖人/));
  if (f.votive && /牧者|教宗|主教|司鐸|傳教|開教/.test(f.title || '')) c.push(...pfAll(/^牧者聖人/));
  if (f.votive && /貞女|會士|聖人|聖婦|聖師|教育|慈善/.test(f.title || '')) c.push(...pfAll(/^(聖人通用|貞女及會士)/));
  c.push(...seasonPrefaces(T, f, dateStr));
  return [...new Set(c)];
}
export const EPS = { I: '感恩經第一式', II: '感恩經第二式', III: '感恩經第三式', IV: '感恩經第四式', Va: '感恩經第五式（甲）', Vb: '感恩經第五式（乙）', Vc: '感恩經第五式（丙）', Vd: '感恩經第五式（丁）' };
function blessingChoices(f, T) {
  const c = [{ id: 'simple', label: '簡式降福' }];
  if (f.blessing && f.blessing.length) c.unshift({ id: 'p', label: '本日隆重祝福' });
  if (T.season === 'easter' || T.key === 'easter') M.blessings.easter.forEach((b, i) => c.push({ id: 'e' + i, label: b.title }));
  M.blessings.ot.forEach((b, i) => c.push({ id: 'o' + i, label: b.title }));
  (M.blessings.tw || []).forEach((b, i) => c.push({ id: 't' + i, label: b.title + '〔感恩祭典〕' }));
  (M.over || []).forEach((b, i) => c.push({ id: 'q' + i, label: b.title }));
  return c;
}

/** Defaults for a day + formulary. */
export function defaults(info, mass, dateStr) {
  const T = info.L.temporal, f = mass.f;
  const big = ['solemnity', 'feast', 'allsouls'].includes(f.rank) || T.wd === 0;
  const gloria = !f.memorial && (f.gloria || f.rank === 'solemnity' || f.rank === 'feast' || (T.wd === 0 && !['adv', 'lent'].includes(T.season)) || /^(oct|east1-)/.test(T.key));
  const creed = !f.memorial && (f.creed || f.rank === 'solemnity' || T.wd === 0);
  const pf = prefaceChoices(f, T, dateStr)[0];
  const bl = blessingChoices(f, T);
  const blessing = bl[0].id === 'p' ? 'p' : big && (f.solemn || T.wd === 0) ? (T.season === 'easter' && bl.find((b) => b.id === 'e1') ? 'e1' : 'o' + (((T.week || 1) - 1) % 6)) : 'simple';
  const dead = /追思|亡者|殯葬|週年彌撒/.test(f.title || '');
  if (f.votive) return { greet: 0, pen: 0, gloria: false, creed: -1, pf: pf === undefined ? 0 : pf, ep: dead ? 'III' : 'II', dead, bless: dead ? (bl.find((b) => /追思亡者/.test(b.label)) || { id: 'simple' }).id : 'simple', rs: 0, alt: {}, ack: 0, np: 0, acc: -1 };
  return { greet: 0, pen: 0, gloria, creed: creed ? 0 : -1, pf: pf === undefined ? 0 : pf, ep: big ? 'III' : 'II', dead, bless: blessing, rs: 0, alt: {}, ack: 0, np: 0, acc: -1 };
}

// ---------- rendering ----------
const SPK = /(主祭|信友|信眾|全體|會眾|執事或主祭|執事\/主祭|執事|主教|主禮|輔祭)\s*[：:;；]/g;
function inl(s) {
  return esc(s).replace(/（([^（）]{1,16})）/g, (m, x) => (/^某|^\d|^聖\.\.\.|^夜|^日|^今天|^這地方/.test(x) ? m : `<span class="ri">（${x}）</span>`)).replace(/\+/g, '<span class="ri">✠</span>');
}
class Out {
  constructor() { this.h = []; }
  sec(t, step = t) { this.h.push(`<h2 class="m-sec" data-step="${esc(step)}">${esc(t)}</h2>`); }
  h3(t, tag, step) { this.h.push(`<h3 class="m-h"${step || STEP_H3.includes(t) ? ` data-step="${esc(step || t)}"` : ''}>${esc(t)}${tag ? ` <span class="tag">${esc(tag)}</span>` : ''}</h3>`); }
  rub(t, cls = '') { this.h.push(`<p class="rub ${cls}">${inl(t)}</p>`); }
  raw(h) { this.h.push(h); }
  cons(x) { this.h.push(`<p class="m-cons">${x.split('\n').map(inl).join('<br>')}</p>`); }   // Words of Consecration: bold, +2px
  say(sp, x, cls = '') {
    const parts = []; let last = 0, cur = sp;
    x.replace(SPK, (m, who, off) => { if (off > 0) parts.push([cur, x.slice(last, off)]); else if (!cur) cur = who; cur = who; last = off + m.length; return m; });
    parts.push([cur, x.slice(last)]);
    for (const [w0, t0] of parts) { const w = (this.map && this.map[w0]) || w0; const t = t0.trim(); if (t) this.h.push(`<p class="m-p ${cls}${PEOPLE.test(w) ? ' ppl' : ''}">${w ? `<span class="spk">${esc(w)}：</span>` : ''}${inl(t)}</p>`); }
  }
  blocks(bs) {
    for (const b of bs) {
      if (b.t === 'h') { if (/^(主祭|可由|可省|可)/.test(b.x)) this.rub(b.x); else this.h3(b.x); }
      else if (b.t === 'r') this.rub(b.x);
      else if (b.t === 'c') this.cons(b.x);
      else this.say(b.sp || '', b.x);
    }
  }
  html() { return this.h.join(''); }
}
const SUP = 'sup';   // texts supplied by the app (not in the sources): marked for checking
// headings the step bar can jump to (besides the sections); the people's parts are marked so presider mode can tone them down
const STEP_H3 = ['集禱經', '領主後經'];
const PEOPLE = /^(信友|信眾|會眾|答)$/;

function readingSlots(items, L) {
  const sun = L.cycles.sunday, wk = L.cycles.weekday;
  const tags = new Set(items.map((r) => r.tag).filter(Boolean));
  const want = [...tags].some((t) => '甲乙丙'.includes(t)) ? sun : wk;
  const its = items.filter((r) => !r.tag || r.tag === want);
  const slots = [];
  for (const r of its) {
    const last = slots[slots.length - 1];
    if (last && last.kind === r.kind) last.alts.push(r); else slots.push({ kind: r.kind, alts: [r] });
  }
  return slots;
}
// the dialogues around the readings come from the 彌撒常規 (ordo.word / ordo.np.word)
function wordSlice(st, from, to) {
  const W = (st.np ? M.ordo.np.word : M.ordo.word) || [];
  const i = W.findIndex((b) => from.test(b.x)), j = W.findIndex((b, k) => k >= i && to.test(b.x));
  return i < 0 ? [] : W.slice(i, j < 0 ? W.length : j + 1);
}
function renderReading(o, it, st = {}) {
  const ref = (it.lines.find((l) => /^恭讀/.test(l)) || '').split(/[　\s]+/).pop();
  const gospel = it.kind === '福音';
  if (gospel) {
    const book = (it.lines.find((l) => /^恭讀/.test(l)) || '恭讀聖福音').replace(/[　\s]+[\d:,，\-–、 ]+.*$/, '').replace(/[　\s].*$/, '');
    o.h3(it.head, ref, '福音');
    const pre = st.np ? wordSlice(st, /^主祭鞠躬/, /^主，願光榮歸於祢/) : wordSlice(st, /^主祭可添香/, /^主，願光榮歸於祢/);
    o.blocks(pre.map((b) => (/^恭讀聖（/.test(b.x) ? { ...b, x: book + '。' } : b)));
  } else o.h3(it.head.replace(/^(答唱詠)[　\s]*/, '$1　'));
  const lines = it.lines.filter((l) => !/^（默想片刻）$/.test(l) && !/^——上主的話/.test(l));
  for (const l of lines) {
    if (/^（.*）$/.test(l)) o.rub(l);
    else if (/^【答】/.test(l)) o.say('答', l.replace(/^【答】[：:]?\s*/, ''));
    else if (/^(領|眾)[：:]/.test(l)) o.raw(`<p class="m-p"><span class="spk">${l[0]}：</span>${inl(l.slice(2).replace(/【答】$/, '')).trim()}${/【答】$/.test(l) ? ' <span class="ri">【答】</span>' : ''}</p>`);
    else if (/^恭讀/.test(l)) { if (!gospel) o.rub(l); }
    else o.say('', l);
  }
  if (it.short_ref) o.rub('短式：' + it.short_ref);
  if (gospel) o.blocks(st.np ? wordSlice(st, /^讀福音後/, /^基督，我們讚美祢/) : wordSlice(st, /^執事或主祭，可向福音經書奉香/, /改過遷善/).filter((b) => !/奉香/.test(b.x)));
  else if (/^讀經/.test(it.kind) && !st.np) o.blocks(wordSlice(st, /^以上是天主的聖言/, /^感謝天主/));
}

// ---------- the Eucharistic Prayer — Taiwan 感恩祭典 (2026-12-01) ----------
// ordo.eucharistic_prayers.I–IV: blocks with optional tag — 'pf' (EP II/IV own preface), 'communicantes' / 'hanc' (EP I ordinary),
// seasonal 'xmas' 'epiphany' 'easter' 'ascension' 'pentecost' ('sunday' EP II only), 'hanc-easter', 'acc' (memorial acclamation),
// 'dead' / 'living' (EP II, III). Va–Vd are the HK texts (own dialogue and preface).
function seasonTag(T, ep) {
  if (/^(xmas|oct\d+|mary-mother)$/.test(T.key)) return 'xmas';
  if (T.key === 'epiphany') return 'epiphany';
  if (/^(easter|holysat)$|^east1-/.test(T.key) || T.key === 'east2-0') return 'easter';
  if (T.key === 'ascension') return 'ascension';
  if (T.key === 'pentecost') return 'pentecost';
  if (ep === 'II' && T.wd === 0) return 'sunday';
  return null;
}
const SEASON_TAGS = ['xmas', 'epiphany', 'easter', 'ascension', 'pentecost', 'sunday'];
function accBlocks(o, ep, st) {
  const own = ep.filter((b) => b.tag === 'acc');
  const i = st.acc === undefined ? -1 : +st.acc;
  if (i < 0 || !M.ordo.acclamations[i]) return o.blocks(own);
  o.blocks(own.map((b) => (b.sp === '信友' ? { ...b, x: M.ordo.acclamations[i] } : b)));
}
function epBody(o, st, f, info) {
  const E = M.ordo.eucharistic_prayers, ep = E[st.ep], T = info.L.temporal;
  const pfBlocks = () => {
    if (st.pf === 'p') { o.h3('頌謝詞', '本日專用'); f.preface.lines.forEach((l, i) => o.say(i === 0 ? '主祭' : '', l)); }
    else if (st.pf === 'ep2' && st.ep === 'II') { o.h3('頌謝詞', '感恩經第二式專用'); o.blocks(ep.filter((b) => b.tag === 'pf')); }
    else { const p = M.ordo.prefaces[st.pf] || M.ordo.prefaces[0]; o.h3(p.title, p.sub); o.blocks(p.body.filter((b) => b.t !== 'r').map((b, i) => (i === 0 ? { ...b, sp: '主祭' } : b))); }
  };
  if (/^V/.test(st.ep)) { o.blocks(ep.slice(1)); return; }        // HK 感恩經第五式: own dialogue and preface
  o.blocks(M.ordo.dialogue.filter((b) => b.t !== 'r' || /^感恩經開始/.test(b.x)));
  if (st.ep === 'IV') { o.h3('頌謝詞', '感恩經第四式專用'); o.blocks(ep.filter((b) => b.tag === 'pf')); } else pfBlocks();
  o.h3('歡呼歌'); o.blocks(M.ordo.sanctus.filter((b) => b.t !== 'r'));
  const sea = seasonTag(T, st.ep), dead = !!st.dead && (st.ep === 'II' || st.ep === 'III');
  const comm = ep.find((b) => b.tag === 'communicantes' && b.t === 's');
  const tail = comm ? comm.x.slice(comm.x.indexOf('※') + 1) : '';
  let accDone = false;
  for (let i = 0; i < ep.length; i++) {
    const b = ep[i], t = b.tag;
    if (t === 'pf') continue;
    if (t === 'acc') { if (!accDone) { accBlocks(o, ep, st); accDone = true; } continue; }
    if (t === 'dead' && !dead) continue;
    if (t === 'living' && dead) continue;
    if (st.ep === 'I') {
      if (t === 'communicantes') { if (sea) continue; if (b.t === 'r') o.rub(b.x.replace(/（聖誕周.*?見下）/, '')); else o.say(b.sp || '', b.x.replace('※', '')); continue; }
      if (SEASON_TAGS.includes(t)) {
        if (t !== sea) continue;
        if (b.t === 'r') { o.rub('紀念諸聖・' + b.x.replace(/[：:]$/, '')); continue; }
        o.say(b.sp || '主祭', b.x.replace(/（接以上※）$|，?（接以上※）/, '，' + tail).replace('，，', '，')); continue;
      }
      if (t === 'hanc' && sea === 'easter') continue;
      if (t === 'hanc-easter' && sea !== 'easter') continue;
      if (t === 'hanc' && b.t === 'r') { o.rub('主祭伸手念：'); continue; }
    }
    if (st.ep === 'II') {
      if (b.t === 'r' && /^特殊禮儀日/.test(b.x)) continue;
      if (SEASON_TAGS.includes(t)) {
        if (t !== sea || b.t === 'r') continue;
        // the insert takes the place of 「因此，我們懇求祢」 at the epiclesis (or stands before it: 主日)
        const k = ep.findIndex((x, j) => j > i && x.t === 's' && /^因此，我們懇求祢派遣聖神/.test(x.x));
        if (/懇求祢，$/.test(b.x) && k > 0) { st._epi = b.x + ep[k].x.replace(/^因此，我們懇求祢/, ''); }
        else o.say('主祭', b.x);
        continue;
      }
      if (b.t === 's' && /^因此，我們懇求祢派遣聖神/.test(b.x) && st._epi) { o.say('主祭', st._epi); delete st._epi; continue; }
    }
    if (b.t === 'r' && /^（?追思彌撒/.test(b.x) && !dead && t !== 'living') continue;
    if (t === 'living' && b.t === 'r') continue;
    o.blocks([b]);
  }
}

/** 禱詞中的小字：「或」「或（國難時）」「（為教宗）」 */
const isRub = (l) => l === '或' || /^或（.*）$/.test(l) || /^（[^）]{1,16}）$/.test(l);
const firstSay = (L) => L.findIndex((l) => !isRub(l));
// The Order of Mass is the Taiwan 感恩祭典 (vol. 1, 1982), with its rubrics (Fr. Gervais, 2026-12-01). st.np: 無信友參與的彌撒規程.
const NP_SPK = { 信友: '輔祭', 全體: '主祭、輔祭', 讀經員: '輔祭', '主祭（執事）': '主祭', '執事（主祭）': '主祭', 執事或主祭: '主祭' };
const part = (O, st, k) => (st.np && O.np && O.np[k] ? O.np[k] : O[k]);
const pick = (list, i) => list[i] || list[0];
function speech(o, lines, first = '主祭') { arr(lines).forEach((l, i) => (isRub(l) ? o.rub(l) : o.say(i === firstSay(arr(lines)) ? first : '', l))); }
export function renderMass(info, mass, st, dateStr) {
  const f = mass.f, T = info.L.temporal, O = M.ordo, o = new Out();
  if (st.np) o.map = NP_SPK;
  if (f.special) return renderSpecial(f);
  const notes = [...(f.sub || []).filter((x) => x.length < 80), ...(f.saintNote || [])];
  if (notes.length) o.raw(`<div class="notes">${notes.map((n) => `<p>${esc(n)}</p>`).join('')}</div>`);
  o.sec('進堂式');
  const sign = part(O, st, 'sign'), iG = sign.findIndex((b) => /^主祭面向/.test(b.x));
  const ant = () => { if (f.entrance && f.entrance.length) { o.h3('進堂詠'); f.entrance.forEach((l) => (/^（.*）$/.test(l) || l === '或' ? o.rub(l) : o.say('', l))); } };
  const signBody = sign.slice(0, iG < 0 ? sign.length : iG);
  if (st.np) o.blocks(signBody);
  else { o.blocks(signBody.slice(0, 1)); ant(); o.blocks(signBody.slice(1)); }
  o.h3('致候詞'); if (iG >= 0) o.blocks(sign.slice(iG)); o.blocks(pick(part(O, st, 'greeting'), st.greet));
  o.h3('懺悔詞'); o.blocks(part(O, st, 'penitential')[st.pen] || O.penitential[st.pen] || O.penitential[0]);   // 第三式（一）–（七）: same for 無信友參與 (speakers mapped)
  if (st.np) { const ky = O.np.kyrie; o.blocks(ky.slice(0, 1)); ant(); if (st.pen < 2) { o.h3('求主垂憐經'); o.blocks(ky.slice(1).filter((b) => b.t !== 'r')); } }
  else if (st.pen < 2) { o.h3('求主垂憐經'); o.blocks(O.kyrie.filter((b) => b.t !== 'r')); }
  if (st.gloria) { o.h3('光榮頌'); o.blocks(O.gloria.filter((b) => b.t !== 'r')); }
  o.h3('集禱經'); o.blocks(part(O, st, 'collect').filter((b) => b.t === 'r' || /請大家祈禱/.test(b.x)).filter((b) => !/^[一二三]、/.test(b.x)).map((b) => (b.t === 'r' ? { ...b, x: b.x.replace(/……（用長結語詞）/, '：') } : b)));
  speech(o, f.collect);

  o.sec('聖道禮儀');
  if (f.votive) {
    renderRawReadings(o, f.rb ? M.votive.rb[f.rb] : [], f);
    o.rub('講道（主日及法定應守之慶節應講道，其他有教友參與彌撒中也最好作簡短講道）');
    if (st.creed >= 0) { o.h3('信經'); o.blocks(pick(O.creed, st.creed)); }
    renderFaithful(o, st, f, info.L.temporal);
    return finishMass(o, f, st, info, O);
  }
  const sets = f.readingSets || [{ label: '', items: f.readings || [] }];
  const set = sets[Math.min(st.rs || 0, sets.length - 1)];
  const slots = readingSlots(set.items, info.L);
  const tabs = [];
  if (sets.length > 1) tabs.push(`<div class="tabs">${sets.map((s, i) => `<button class="pill" data-m="rs:${i}" aria-pressed="${i === (st.rs || 0)}">${esc(s.label)}</button>`).join('')}</div>`);
  if (tabs.length) o.raw(tabs.join(''));
  if (!slots.length) o.rub('（本日讀經尚未收錄）');
  slots.forEach((sl, si) => {
    const ai = Math.min((st.alt || {})[si] || 0, sl.alts.length - 1);
    if (sl.alts.length > 1) o.raw(`<div class="tabs">${sl.alts.map((a, j) => `<button class="pill" data-m="alt:${si}:${j}" aria-pressed="${j === ai}">${esc(sl.kind + (a.form ? '・' + a.form : '・' + '一二三四五六'[j]))}</button>`).join('')}</div>`);
    renderReading(o, sl.alts[ai], st);
  });
  if (!st.np) o.rub('講道（主日及法定應守之慶節應講道，其他有教友參與彌撒中也最好作簡短講道）');
  if (st.creed >= 0) { o.h3('信經'); o.blocks(pick(O.creed, st.creed)); }
  renderFaithful(o, st, f, info.L.temporal);

  return finishMass(o, f, st, info, O);
}

function finishMass(o, f, st, info, O) {
  o.sec('聖祭禮儀');
  o.blocks(part(O, st, 'offertory'));
  o.h3('獻禮經'); o.rub(st.np ? '主祭伸手念「獻禮經」：' : '主祭伸手念「獻禮經」：');
  speech(o, f.offerings);
  o.sec(EPS[st.ep], '感恩經');
  epBody(o, st, f, info);
  o.sec('領主禮');
  const com = part(O, st, 'communion'), iA = com.findIndex((b) => /開始唱“領主詠”|念領主詠/.test(b.x));
  o.blocks(iA >= 0 ? com.slice(0, iA + 1) : com);
  if (f.communion && f.communion.length) { o.h3('領主詠'); f.communion.forEach((l) => (/^（.*）$/.test(l) || l === '或' ? o.rub(l) : o.say('', l))); }
  if (iA >= 0) o.blocks(com.slice(iA + 1));
  const pc = part(O, st, 'postcommunion');
  o.h3('領主後經'); o.blocks(pc.filter((b) => !/阿們/.test(b.x)).map((b) => (b.t === 'r' ? { ...b, x: b.x.replace(/……（用短結語詞）/, '：') } : b)));
  speech(o, f.postcommunion);

  o.sec('禮成式');
  const con = part(O, st, 'concluding');
  const bl = st.bless;
  const BSRC = { o: M.blessings.ot, e: M.blessings.easter, t: M.blessings.tw || [], q: M.over || [] };
  const bobj = bl === 'p' ? { title: '隆重祝福', lines: f.blessing } : bl && BSRC[bl[0]] ? BSRC[bl[0]][+bl.slice(1)] : null;
  const iB = con.findIndex((b) => b.tag === 'bless');
  o.blocks(con.slice(0, iB));
  if (bobj) { o.h3(bobj.title); bobj.lines.forEach((l) => (/^（.*）$/.test(l) ? o.rub(l) : o.say('', l))); }
  else o.blocks(con.filter((b) => b.tag === 'bless' && !(b.t === 'r' && /取代/.test(b.x))));
  o.blocks(con.slice(iB).filter((b) => b.tag !== 'bless'));
  return o.html();
}

// 信友禱詞舉例 (《感恩祭典》卷一 附錄四), 2026-11-30 — data M.faithful [{id,title,lines}]
export function faithfulDefault(f, T) {
  const ids = (M.faithful || []).map((x) => x.id);
  const want = /追思|亡者|殯葬|週年彌撒/.test(f.title || '') ? 'dead' : (T.key === 'palm' || /^holy-/.test(T.key) || T.season === 'tri') ? 'holy'
    : ({ adv: 'adv', xmas: 'xmas', lent: 'lent', easter: 'easter' })[T.season] || 'ot';
  return Math.max(0, ids.indexOf(want));
}
function renderFaithful(o, st, f, T) {
  const all = M.faithful || [];
  const i = st.uni === undefined ? faithfulDefault(f, T) : st.uni;
  if (i < 0 || !all[i]) return;
  o.h3('信友禱詞', '舉例・' + all[i].title);
  for (const l of all[i].lines) {
    const m = l.match(/^(主祭|領|答)：(.*)$/);
    if (!m) o.rub(l);
    else o.raw(`<p class="m-p${m[1] === '答' ? ' ppl' : ''}"><span class="spk">${esc(m[1])}：</span>${inl(m[2])}</p>`);
  }
}

function renderRawReadings(o, lines, f) {
  if (!lines.length) { o.rub('（本彌撒讀經：按禮規選用）'); return; }
  for (const l of lines) {
    if (l.startsWith('§')) o.h3(l.slice(1));
    else if (/^\d{1,2}\s*\S/.test(l) && l.length < 60 && /[（(]/.test(l)) o.raw(`<p class="m-p ropt">${esc(l)}</p>`);
    else if (/^¶?答[：:]/.test(l)) o.say('答', l.replace(/^¶?答[：:]\s*/, ''));
    else if (/^¶?(恭讀|見|或)/.test(l) || /見（\d+）頁/.test(l)) o.rub(l.replace(/^¶/, ''));
    else o.say('', l.replace(/^¶/, ''));
  }
}

function renderSpecial(f) {
  const o = new Out();
  o.raw(`<div class="notes"><p>本日禮儀按其專有次序舉行，以下全錄香港教區禮儀委員會經文；感恩經及其他常用部分見「彌撒常規」。</p></div>`);
  for (const l of f.lines) {
    if (/^(領|眾|答|主祭|主禮|信友|信眾|全體|會眾|執事|輔祭|讀經員)[：:]/.test(l)) o.say('', l);
    else if (/^（.*）$/.test(l) || /^(若|如|在|主祭|主禮|全體|信友|執事)[^：:]{4,}[。：]$/.test(l) && l.length < 60) o.rub(l);
    else if (l.length <= 14 && !/[。！？，]/.test(l)) o.h3(l);
    else o.say('', l);
  }
  return o.html();
}

// ---------- the options panel ----------
export function optionsPanel(info, list, cur, st, dateStr) {
  const f = cur.f, T = info.L.temporal;
  const sel = (key, label, opts, val, dis) => `<label class="mopt"><span>${esc(label)}</span><select data-ms="${key}"${dis ? ' disabled' : ''}>${opts.map(([v, t]) => `<option value="${esc(String(v))}"${String(v) === String(val) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  if (f.special) return `<div class="mpanel">${massSel(list, cur)}</div>`;
  const pfc = prefaceChoices(f, T, dateStr);
  const pfOpts = [];
  for (const c of pfc) pfOpts.push([c, c === 'p' ? '本日專用頌謝詞' : M.ordo.prefaces[c].title]);
  if (st.ep === 'II') pfOpts.unshift(['ep2', '感恩經第二式專用頌謝詞']);
  pfOpts.push(['', '──────────']);
  M.ordo.prefaces.forEach((p, i) => { if (!pfc.includes(i)) pfOpts.push([i, p.title]); });
  const ownPf = ['IV', 'Va', 'Vb', 'Vc', 'Vd'].includes(st.ep);
  const bl = blessingChoices(f, T).map((b) => [b.id, b.label]);
  return `<details class="mpanel" data-m="panel"${st.closed ? '' : ' open'}><summary>彌撒選項　<small>${esc(EPS[st.ep])}・${esc(pfOpts.find(([v]) => String(v) === String(st.pf))?.[1]?.replace(/（.*$/, '') || '')}</small></summary>${massSel(list, cur)}
  <div class="mopts">
  ${sel('greet', '致候詞', [[0, '第一式'], [1, '第二式'], [2, '第三式']], st.greet)}
  ${sel('pen', '懺悔詞', [[0, '第一式（我向全能的天主）'], [1, '第二式'], [2, '第三式（求祢垂憐）'], ...M.ordo.penitential.slice(3).map((_, i) => [i + 3, '第三式（' + '一二三四五六七八九'[i] + '）'])], st.pen)}
  ${sel('gloria', '光榮頌', [[1, '念'], [0, '不念']], st.gloria ? 1 : 0)}
  ${sel('creed', '信經', [[0, '尼西亞信經'], [1, '宗徒信經'], [-1, '不念']], st.creed)}
  ${(M.faithful || []).length ? sel('uni', '信友禱詞', [...M.faithful.map((x, i) => [i, '舉例：' + x.title]), [-1, '不顯示']], st.uni === undefined ? faithfulDefault(f, T) : st.uni) : ''}
  ${sel('ep', '感恩經', Object.entries(EPS), st.ep)}
  ${sel('pf', '頌謝詞', pfOpts, st.pf, ownPf)}
  ${sel('bless', '降福', bl, st.bless)}
  ${st.ep === 'II' || st.ep === 'III' ? sel('dead', '為亡者', [[0, '否'], [1, '是（追思彌撒經文）']], st.dead ? 1 : 0) : ''}
  ${/^V/.test(st.ep) ? '' : sel('acc', '祝聖後歡呼', [[-1, '本式所印'], ...M.ordo.acclamations.map((a, i) => [i, '（' + '一二三'[i] + '）' + a.slice(0, 12) + '…'])], st.acc === undefined ? -1 : st.acc)}
  ${sel('np', '彌撒規程', [[0, '有信友參與'], [1, '無信友參與（輔祭）']], st.np ? 1 : 0)}
  </div>
  <div class="mbtns"><button class="pill" data-m="reset">恢復預設</button><button class="pill" data-m="print">列印</button></div></details>`;
}
function massSel(list, cur) {
  if (list.more.some((m) => m.group)) {
    const groups = []; for (const m of list.more) { let g = groups.find((x) => x.t === m.group); if (!g) groups.push(g = { t: m.group, it: [] }); g.it.push(m); }
    return `<label class="mopt wide"><span>彌撒</span><select data-ms="mass">${list.list.map((m) => `<option value="${esc(m.id)}"${m.id === cur.id ? ' selected' : ''}>${esc(m.label)}</option>`).join('')}${groups.map((g) => `<optgroup label="${esc(g.t)}">${g.it.map((m) => `<option value="${esc(m.id)}"${m.id === cur.id ? ' selected' : ''}>${esc(m.label)}</option>`).join('')}</optgroup>`).join('')}</select></label>`;
  }
  const all = [...list.list.map((m) => [m.id, m.label]), ...(list.more.length ? [['', '── 其他彌撒 ──'], ...list.more.map((m) => [m.id, m.label])] : [])];
  return `<label class="mopt wide"><span>彌撒</span><select data-ms="mass">${all.map(([v, t]) => `<option value="${esc(v)}"${v === cur.id ? ' selected' : ''}${v === '' ? ' disabled' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
}
export function massTitle(cur) { return cur.f.title || cur.label; }
export { WD };

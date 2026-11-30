// 祝福禮典 — Book of Blessings viewer for OBLATIO (v8 interface, Fr. Gervais 8 Nov 2026).
// Data: data/blessings.json (build/blessings/build_blessings.py → polish → strip_rubrics → format_refs → merge_petitions): parts → chapters → blocks.
// v8: one rite per screen (a chapter is split at its 壹/甲/… headings); a chapter outline; a sticky bar with the rite's own steps,
// the current step highlighted and a 「你在這裡」 line; an options panel (minister 司鐸/執事 or 平信徒, the 「或念」 alternatives,
// other forms of the same rite) whose choices are saved per rite; and a presider mode (no rubrics but the actions, larger type,
// screen kept awake, tap or pedal to turn the page).
let B = null;
export async function loadBlessings(base = 'data/') {
  if (!B) B = await (await fetch(base + 'blessings.json')).json();
  if (!FOLD) { try { FOLD = (await (await fetch(base + 't2s.json')).json()).c; } catch { FOLD = {}; } }
  return B;
}

// ---------- search (v43): full text, 繁/简 alike, everyday keywords ----------
// Query and text are both folded to simplified characters, one character for one (so positions match),
// so 车 finds 車 and 唸 finds 念. Spaces and punctuation in the query are ignored.
let FOLD = null;
const fold = (s) => String(s).toLowerCase().replace(/[\u3400-\u9fff]/g, (c) => (FOLD && FOLD[c]) || c);
function cleanQ(q) {
  let t = String(q).replace(/[\s　、，。：；！？「」『』（）()\-—…·・.,:;!?'"]/g, '');
  // 「祝福汽車」「汽車的祝福」「房屋降福禮」 → the thing itself
  const a = t.replace(/^(?:祝福|降福|祝聖)/, ''); if (a) t = a;
  const b = t.replace(/的?(?:祝福|降福|祝聖)(?:禮|儀式)?$/, ''); if (b) t = b;
  return t;
}
// everyday words → chapter (and, where given, the rite whose title contains the second item)
const KEYWORDS = [
  ['c0', null, '家人 一家 全家 家居 夫婦 夫妻 結婚 婚姻 週年 金婚 銀婚 子女 孩子 小孩 兒女 幼兒 嬰兒 BB 洗禮後'],
  ['c0', '兒童', '兒童 小朋友 小孩 孩子 嬰兒 BB 幼兒 學童'],
  ['c0', '待產', '孕婦 懷孕 有孕 待產 臨盆 產前 生產 媽媽'],
  ['c0', '產後', '產後 坐月 生產後 新生'],
  ['c0', '居家老人', '老人 長者 老人家 長輩 公公 婆婆 爺爺 嫲嫲 祖父母 外公 外婆'],
  ['c0', '夫婦', '夫婦 夫妻 結婚週年 金婚 銀婚 婚姻 結婚紀念'],
  ['c0', '父母祝福子女', '父母 爸爸 媽媽'],
  ['c1', null, '病人 病者 患病 生病 有病 探病 住院 病床 手術 開刀 癌症 康復 醫治'],
  ['c1', '兒童', '病童 生病小孩 患病兒童'],
  ['c2', null, '傳教 福傳 宣教 傳道 傳教士 派遣'],
  ['c3', null, '教理 要理 慕道 慕道班 主日學 導師 要理老師 教理老師 傳道員'],
  ['c4', null, '聖經分享 祈禱會 查經 讀經班 聚會 祈禱聚會'],
  ['c5', null, '消防 救護 救護車 警察 救生 紅十字 救援 搜救 義工 急救'],
  ['c6', null, '朝聖 朝聖團 聖地 羅馬 露德 法蒂瑪 世青 世界青年日'],
  ['c7', null, '旅行 旅遊 出門 出國 出差 移民 留學 遠行 出發 上路 啟程 返鄉'],
  ['c8', null, '奠基 動土 破土 開工 地基 基石 建堂 工地 興建'],
  ['c9', null, '房屋 新居 新屋 入伙 搬屋 搬家 遷居 住宅 單位 屋企 家居 公寓 灑聖水'],
  ['c10', null, '修院 修道院 隱修院'],
  ['c11', null, '會院 修會 修女院'],
  ['c12', null, '學校 校舍 大學 中學 小學 幼稚園 幼兒園 學生 老師 開學 校園'],
  ['c13', null, '圖書館 書室 書館'],
  ['c14', null, '醫院 診所 診療所 安老院 護老院 老人院 療養院 病房'],
  ['c15', null, '公司 寫字樓 辦公室 工廠 商店 店舖 店鋪 舖頭 鋪頭 餐廳 開張 開業 生意 商舖'],
  ['c16', null, '電台 電視台 報館 報社 印刷 出版社 傳媒 媒體 網站 錄音室'],
  ['c17', null, '球場 體育館 運動場 泳池 游泳池 健身室 健身房 運動'],
  ['c18', null, '汽車 私家車 車 的士 計程車 巴士 公車 小巴 貨車 電單車 摩托車 單車 自行車 船 遊艇 漁船 飛機 火車 地鐵 港鐵 道路 公路 橋 隧道 碼頭 機場 車站 交通'],
  ['c19', null, '電腦 手提電腦 手機 電話 平板 ipad 科技 儀器 實驗室 伺服器 設備'],
  ['c20', null, '工具 機器 機械 農具 器材'],
  ['c21', null, '動物 寵物 狗 貓 魚 雀 鳥 牲畜 牛 馬 羊 聖方濟'],
  ['c22', null, '農田 田地 牧場 果園 菜園 種植 播種 農場'],
  ['c23', null, '收成 初熟 豐收 果實 收割 農產品'],
  ['c25', null, '洗禮池 聖洗池 領洗池 洗禮 領洗 聖洗泉'],
  ['c26', '主教或主席座位', '主席座 主教座 座位'],
  ['c26', '讀經台', '讀經台 讀經檯'],
  ['c26', '聖體櫃', '聖體櫃 聖體龕'],
  ['c26', '懺悔聖事', '告解亭 告解室 修和室 懺悔室 告解 修和'],
  ['c27', null, '大門 教堂門 堂門 新門'],
  ['c28', null, '十字架 苦像 苦架'],
  ['c29', null, '聖像 雕像 塑像 聖畫 畫像 苦像 聖人像'],
  ['c29', '耶穌基督', '耶穌像 聖心像 聖嬰像 救主像'],
  ['c29', '聖母', '聖母像 聖母 瑪利亞'],
  ['c29', '聖人聖女', '聖人像 聖女像 主保像 聖若瑟像'],
  ['c30', null, '鐘 鐘樓 大鐘'],
  ['c31', null, '風琴 管風琴 琴 電子琴'],
  ['c32', null, '聖爵 聖盤 聖體盒 祭衣 祭披 禮儀用品 祭器 聖器 聖爵布 祭台布'],
  ['c33', null, '聖水 祝聖水 降福水 水'],
  ['c34', null, '苦路 拜苦路 十四處'],
  ['c35', null, '墓地 墳場 墳墓 墳 墓碑 骨灰 骨灰龕 靈灰 靈灰安置所 掃墓 清明'],
  ['c36', null, '食物 飲品 飲料 餅 麵包 酒 油 鹽 蛋 復活蛋 水果 食品'],
  ['c36', '水泉或水井', '水井 井 水泉 泉水'],
  ['c37', null, '聖牌 聖物 苦像 聖相 聖卡 聖像卡 頸鏈 十字架頸鏈 掛件 熱心敬禮 敬禮用品 祈禱卡'],
  ['c38', null, '玫瑰經 念珠 唸珠 唸玫瑰經'],
  ['c39', null, '聖衣 聖母聖衣 加爾默羅 肩衣'],
  ['x1', null, '馬槽 聖誕 聖誕節 聖誕馬槽 聖誕馬槽 聖嬰 耶穌誕生 主降生 白冷 伯利恆 將臨期 crib'],
  ['c40', null, '謝恩 感恩 多謝 生日 週年 紀念日 銀慶 金慶 鑽禧 晉鐸 發願 退休 謝主'],
];
let KW = null;
function keywordIndex() {
  if (KW) return KW;
  KW = [];
  for (const [cid, riteT, words] of KEYWORDS) {
    const f = findChapter(cid); if (!f) continue;
    const rite = riteT ? build(f.c).rites.find((r) => r.title.includes(riteT) || r.path.some((x) => x.includes(riteT))) : null;
    if (riteT && !rite) continue;
    for (const w of words.split(/\s+/)) if (w) KW.push({ w: fold(w), cid, rite: rite ? rite.id : null });
  }
  return KW;
}
const riteText = (r) => (r._t ??= [r.title, ...r.path, ...r.note.map((b) => b.t), ...r.blocks.map((b) => b.t)].filter(Boolean).join('\n'));
const riteFold = (r) => (r._f ??= fold(riteText(r)));
/** up to n snippets of the rite's text around the matches, the match marked */
function snippets(r, fq, n = 2) {
  const t = riteText(r), f = riteFold(r), out = []; let i = f.indexOf(fq), count = 0;
  while (i >= 0) {
    count++;
    if (out.length < n) {
      let a = Math.max(0, i - 10), z = Math.min(t.length, i + fq.length + 14);
      const nl1 = t.lastIndexOf('\n', i); if (nl1 >= a) a = nl1 + 1;
      const nl2 = t.indexOf('\n', i + fq.length); if (nl2 >= 0 && nl2 < z) z = nl2;
      out.push((a > 0 && t[a - 1] !== '\n' ? '…' : '') + esc(t.slice(a, i)) + '<mark>' + esc(t.slice(i, i + fq.length)) + '</mark>' + esc(t.slice(i + fq.length, z)) + (z < t.length && t[z] !== '\n' ? '…' : ''));
    }
    i = f.indexOf(fq, i + fq.length);
  }
  return { out, count };
}
/** highlight and scroll to the first place in an opened rite where the search term occurs */
let pendingFind = '';
function revealFind(el) {
  const q = pendingFind; pendingFind = ''; if (!q) return;
  const fq = fold(q), root = el.querySelector('.b-rite'); if (!root) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const i = fold(n.nodeValue).indexOf(fq); if (i < 0) continue;
    const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + fq.length);
    const m = document.createElement('mark'); m.className = 'b-find'; r.surroundContents(m);
    const d = m.closest('details'); if (d) d.open = true;
    setTimeout(() => { m.scrollIntoView({ block: 'center' }); }, 30);
    return;
  }
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SPK = /^(主禮|主祭|眾答|眾念|眾|全體|領|啟|應|讀經員|執事|輔祭|司鐸|父母|答)([（(][^）)]{0,12}[)）])?(答)?[：:]/;
const OR = /^或念\s*[：:]?$/;
const ACT = /灑|按手|伸開雙手|奉香|上香|添香|授與|授予|交給|披|點燃|點燭|十字|聖水|俯首|跪|起立|遊行|揭幕|戴上|佩戴|覆蓋/;

function inl(s) {
  return esc(s).replace(/（([^（）]{1,16})）/g, (m, x) => (/^(某|\d)/.test(x) ? m : `<span class="ri">（${x}）</span>`))
    .replace(/✠/g, '<span class="ri">✠</span>').replace(/【答】/g, '<span class="ri">【答】</span>');
}
function line(b, i) {
  const t = b.t;
  if (b.k === 'sub') return `<h3 class="m-h b-sub">${esc(t)}</h3>`;
  if (b.k === 'h') return `<h3 class="m-h" data-step="${esc(t)}" id="bs${i}">${esc(t)}</h3>`;
  if (b.k === 'rub') return `<p class="rub${ACT.test(t) ? ' act' : ''}">${inl(t)}</p>`;
  if (b.k === 'opt') {
    // Bible reference like 格前12:12-14（title）: the title in smaller type
    const r = t.match(/^(.{0,3}[^\s（(：:]{1,5}\d+:[\dabc,\-– :]*[\dabc])(（[^（）]*）?)?(.*)$/s);
    if (r && r[2]) return `<p class="m-p ropt">${esc(r[1])}<span class="ref-t">${esc(r[2])}</span>${esc(r[3])}</p>`;
    // reading heading 恭讀聖路加福音　路17:11-19: keep the reference on one line
    const h = t.match(/^(恭讀\S+　)(\S+)$/);
    if (h) return `<p class="m-p ropt">${esc(h[1])}<span class="nw">${esc(h[2])}</span></p>`;
    return `<p class="m-p ropt">${esc(t)}</p>`;
  }
  if (b.k === 'resp') return `<p class="m-p"><span class="spk">答：</span>${inl(t.replace(/^答[：:]\s*/, ''))}</p>`;
  const m = t.match(SPK);
  if (m) return `<p class="m-p"><span class="spk">${esc(t.slice(0, m[0].length - 1))}：</span>${inl(t.slice(m[0].length))}</p>`;
  if (b.pet) return `<p class="m-p b-pet">${inl(t)}</p>`;
  if (/^[\-－—一]\s*求/.test(t)) return `<p class="m-p b-pet">${inl(t.replace(/^[\-－—一]\s*/, ''))}</p>`;
  return `<p class="m-p">${inl(t)}</p>`;
}

// ---------- chapter titles ----------
// 「第十二章新學校或大學祝福儀式」 → { n: '十二', title: '新學校或大學祝福儀式' }
const CN = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
function cnum(s) { let n = 0, cur = 0; for (const ch of s) { if (ch === '十') { n += (cur || 1) * 10; cur = 0; } else cur = CN[ch] || 0; } return n + cur; }
function splitTitle(t) {
  const m = t.match(/^第([一二三四五六七八九十]+)章(㈠|㈡)?\s*(.*)$/);
  if (m) return { n: cnum(m[1]) + (m[2] || ''), title: m[3] };
  const x = t.match(/^補編([一二三四五六七八九十]+)\s*(.*)$/);   // supplement (not in the 1984 book): 補1, 補2 …
  return x ? { n: '補' + cnum(x[1]), title: x[2] } : { n: '', title: t };
}
const partTitle = (t) => t.replace(/^(第[一二三四五]部分)\s*/, '$1　');
const chapters = () => B.parts.flatMap((p) => p.chapters.map((c) => ({ p, c })));
export function findChapter(id) {
  for (const p of B.parts) for (const c of p.chapters) if (c.id === id) return { p, c };
  return null;
}

// ---------- rites: a chapter split at its section headings ----------
// rank 0 = 1、2、…（formerly 壹、貳、…; stored as b.rank）  rank 1 = 1、2、…（formerly 甲、乙、…） / ㈠  rank 2 = anything else (祝福儀式, 簡式, 第一式 …)
const rankOf = (t) => (/^[壹貳參叁肆伍陸柒捌玖拾]、/.test(t) ? 0 : /^(?:[甲乙丙芮丁戊己庚]|\d{1,2})、|^[㈠㈡㈢㈣]/.test(t) ? 1 : 2);
function build(c) {
  if (c._r) return c._r;
  const units = []; let cur = { id: c.id + 'p', title: '', rank: 9, blocks: [], pre: true };
  for (const b of c.blocks) {
    if (b.k === 'section') { units.push(cur); cur = { id: b.id, title: b.t, rank: b.rank ?? rankOf(b.t), blocks: [] }; }
    else cur.blocks.push(b);
  }
  units.push(cur);
  const isRite = (u) => u.blocks.some((b) => b.k !== 'rub');
  const stack = [], outline = [], rites = []; let note = [];
  for (const u of units) {
    if (u.pre && !u.blocks.length) continue;
    if (u.pre) { u.depth = 0; u.title = units.length > 1 ? '祝福儀式' : splitTitle(c.title).title; }
    else {
      while (stack.length && stack[stack.length - 1].rank >= u.rank) stack.pop();
      u.parent = stack[stack.length - 1] || null; u.depth = stack.length; stack.push(u);
    }
    u.c = c;
    if (isRite(u)) {
      // the rubrics before the rite's first heading or text are guidance: folded into 「說明」
      let k = 0; while (k < u.blocks.length && u.blocks[k].k === 'rub' && !OR.test(u.blocks[k].t)) k++;
      u.rite = true; u.note = [...note, ...u.blocks.slice(0, k)]; u.blocks = u.blocks.slice(k); note = []; rites.push(u);
    }
    else note.push(...u.blocks);
    outline.push(u);
  }
  if (note.length && rites.length) rites[rites.length - 1].blocks.push(...note);
  rites.forEach((r, i) => { r.k = i; r.path = []; for (let p = r.parent; p; p = p.parent) r.path.unshift(p.title); });
  return (c._r = { outline, rites });
}
const allRites = () => chapters().flatMap(({ c }) => build(c).rites);
export function findRite(id) { return allRites().find((r) => r.id === id) || null; }
/** what to show for a chapter id: its outline, or its only rite */
export function chapterTarget(cid) { const r = findChapter(cid); if (!r) return null; const { rites } = build(r.c); return rites.length === 1 ? { rite: rites[0].id } : { chap: cid }; }

// ---------- 「或念」 alternatives ----------
const spkOf = (b) => (b && b.k === 'opt' ? 'opt' : ((b && b.t) || '').match(/^([^：:]{1,4})[：:]/)?.[1] || '');
function incipit(blocks) {
  const o = blocks.find((b) => b.k === 'opt'); if (o) return o.t.replace(/（.*$/, '').replace(/^恭讀\S*　/, '');
  const b = blocks.find((x) => x.k === 'text') || blocks[0];
  const t = b.t.replace(SPK, '').replace(/[（(][^）)]*[）)]/g, '').replace(/^[：:\s]+/, '');
  return t.length > 9 ? t.slice(0, 8) + '…' : t;
}
/** blocks → list of items: {b} for a single block, {g} for a group of alternatives */
function itemize(blocks) {
  const items = []; let seg = null;
  const close = () => { if (seg) { items.push(seg); seg = null; } };
  for (const b of blocks) {
    if ((b.k === 'rub' || b.k === 'text') && OR.test(b.t)) { close(); items.push({ or: true }); continue; }
    if (b.k === 'text' && /.或念[：:]$/.test(b.t)) { (seg ||= { seg: [] }).seg.push({ ...b, t: b.t.replace(/\s*或念[：:]$/, '') }); close(); items.push({ or: true }); continue; }
    if (b.k === 'text' || b.k === 'resp' || b.k === 'opt') { (seg ||= { seg: [] }).seg.push(b); continue; }
    close(); items.push({ b });
  }
  close();
  const out = [];
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (!it.seg) { if (it.or) out.push({ b: { k: 'rub', t: '或念：' } }); else out.push(it); continue; }
    const prevSub = out.length && out[out.length - 1].b && out[out.length - 1].b.k === 'sub' ? out[out.length - 1].b.t : null;
    const alts = [{ blocks: it.seg, label: prevSub }];
    let j = i + 1;
    for (;;) {
      let k = j, lab = null;
      while (items[k] && items[k].b && items[k].b.k === 'sub') { lab = items[k].b.t; k++; }
      if (items[k] && items[k].or && items[k + 1] && items[k + 1].seg) { alts.push({ blocks: items[k + 1].seg, label: lab }); j = k + 2; } else break;
    }
    if (alts.length === 1) { it.seg.forEach((b) => out.push({ b })); continue; }
    if (prevSub && alts[0].label) out.pop();
    // the part of the first run that comes before the alternative (e.g. 「因父…」 before two greetings) stays common
    const sp = spkOf(alts[1].blocks[0]); let common = [];
    if (sp) {
      const a0 = alts[0].blocks; let cut = -1;
      for (let x = a0.length - 1; x > 0; x--) if (spkOf(a0[x]) === sp) { cut = x; break; }
      if (cut > 0 && !a0.slice(0, cut).some((b) => b.pet) && !(sp === 'opt' && cut === 0)) { common = a0.slice(0, cut); alts[0].blocks = a0.slice(cut); }
    }
    common.forEach((b) => out.push({ b }));
    alts.forEach((a, n) => { a.label = a.label || incipit(a.blocks) || '第' + '一二三四五六七八九'[n] + '式'; });
    out.push({ g: alts });
    i = j - 1;
  }
  return out;
}

// ---------- per-rite settings ----------
let store = { get: (k, d) => d, set() {} };
export function setStore(s) { store = s; }
const who = () => store.get('bwho', 'ord');
const optsOf = (id) => store.get('bopt.' + id, null) || { alt: {} };

/** the rite as it will be said: minister filter, alternatives chosen */
function riteModel(r) {
  const w = who(), o = optsOf(r.id);
  const keep = (b) => w === 'all' || !b.who || b.who === w;
  const items = itemize(r.blocks.filter(keep));
  let step = '', gi = 0; const groups = [];
  for (const it of items) {
    if (it.b && it.b.k === 'h') step = it.b.t;
    if (it.g) { it.id = 'g' + gi++; it.step = step; it.sel = Math.min(o.alt[it.id] || 0, it.g.length - 1); groups.push(it); }
  }
  return { items, groups, all: !!o.all, hasWho: r.blocks.some((b) => b.who), o };
}

// ---------- index ----------
export function renderIndex(q = '') {
  return `<h1 class="mtitle">祝福禮典</h1>` +
    `<input class="b-search" type="search" placeholder="搜尋：家庭、病人、房屋、念珠…" value="${esc(q)}" data-b="search" aria-label="搜尋祝福" autocomplete="off">` +
    `<div class="b-results">${renderIndexResults(q)}</div>`;
}
/** the part of the index below the search box (re-rendered on its own while typing, so the IME is not interrupted) */
export function renderIndexResults(q = '') {
  const ql = cleanQ(q), fq = fold(ql);
  const out = [];
  const last = findRite(store.get('brecent', '') || '');
  if (last && !ql) {
    const { n } = splitTitle(last.c.title);
    out.push(`<a href="#" class="b-last" data-rite="${last.id}"><small>上次打開</small><span>${n ? n + '　' : ''}${esc(last.title)}</span><span class="b-arr" aria-hidden="true">›</span></a>`);
  }
  // keyword hits: chapter → set of rite ids (null = the chapter itself)
  const kw = new Map();
  if (fq) for (const k of keywordIndex()) if (k.w === fq || (fq.length >= 2 && k.w.length >= 2 && (k.w.includes(fq) || fq.includes(k.w)))) {
    if (!kw.has(k.cid)) kw.set(k.cid, new Set()); if (k.rite) kw.get(k.cid).add(k.rite);
  }
  const card = ({ c, rites, sec, txt }) => {
    const { n, title } = splitTitle(c.title);
    let h = `<div class="b-card"><a href="#" class="b-main" data-chap="${c.id}"><span class="b-num">${n}</span><span class="b-tt">${esc(title)}</span>` +
      `${rites.length > 1 ? `<span class="b-cnt">${rites.length} 式</span>` : ''}<span class="b-arr" aria-hidden="true">›</span></a>` +
      (sec.length ? `<div class="b-secs">${sec.map((r) => `<a href="#" data-rite="${r.id}">${esc(r.title)}</a>`).join('')}</div>` : '');
    if (txt.length) {
      const show = txt.slice(0, 4);
      h += `<div class="b-hits">${show.map(({ r, out: sn, count }) => `<a href="#" class="b-hit" data-rite="${r.id}" data-find="${esc(ql)}">` +
        `<span class="b-hit-t">${esc(rites.length > 1 ? r.title : '內文')}${count > 1 ? `<small>${count} 處</small>` : ''}</span>` +
        sn.map((x) => `<span class="b-hit-s">${x}</span>`).join('') + '</a>').join('')}` +
        (txt.length > show.length ? `<small class="b-hit-more">另有 ${txt.length - show.length} 式含「${esc(ql)}」</small>` : '') + '</div>';
    }
    return h + '</div>';
  };
  const groups = B.parts.filter((p) => p.chapters.length).map((p) => ({ p, chs: p.chapters.map((c) => {
    const { rites } = build(c);
    if (!fq) return { c, rites, sec: [], txt: [], strong: true };
    const ctHit = fold(c.title).includes(fq), kwr = kw.get(c.id);
    const sec = rites.filter((r) => (!ctHit && (fold(r.title).includes(fq) || r.path.some((x) => fold(x).includes(fq)))) || (kwr && kwr.has(r.id)));
    const txt = rites.map((r) => ({ r, ...snippets(r, fq) })).filter((x) => x.count);
    return { c, rites, sec, txt, strong: ctHit || !!kwr || sec.length > 0, show: ctHit || !!kwr || sec.length || txt.length };
  }).filter((x) => !fq || x.show) }));
  const strong = groups.flatMap((g) => g.chs.filter((x) => x.strong));
  const weak = groups.map((g) => ({ p: g.p, chs: g.chs.filter((x) => !x.strong) })).filter((g) => g.chs.length);
  const any = strong.length || weak.length;
  if (!fq) for (const g of groups) out.push(`<h2 class="b-group">${esc(partTitle(g.p.title))}</h2><div class="b-grid">${g.chs.map(card).join('')}</div>`);
  else {
    // best matches first (chapter or rite title, or an everyday keyword), then every other rite whose text has the word
    if (strong.length) out.push(`<h2 class="b-group">最相符</h2><div class="b-grid">${strong.map(card).join('')}</div>`);
    if (weak.length) {
      out.push(`<h2 class="b-group">${strong.length ? '其他' : ''}內文提及「${esc(ql)}」</h2>`);
      for (const g of weak) out.push(`<h3 class="b-subgroup">${esc(partTitle(g.p.title))}</h3><div class="b-grid">${g.chs.map(card).join('')}</div>`);
    }
  }
  if (!any) out.push(`<p class="empty">找不到相符的祝福。</p>`);
  out.push(`<div class="notes b-src"><p>中國主教團禮儀委員會編譯《祝福禮典》（1984年拉丁文版）。只保留書中印出全文的讀經；其他僅列出章節的讀經選項已刪去。用語已按香港教區習慣（阿們等）。「補編」各項不屬原書。</p></div>`);
  return out.join('');
}

// ---------- chapter outline ----------
function outlineHtml(c, curId) {
  const { outline } = build(c);
  return `<ol class="b-tree">${outline.map((u) => u.rite
    ? `<li class="d${u.depth}${u.id === curId ? ' cur' : ''}"><a href="#" data-rite="${u.id}"><span>${esc(u.title)}</span><span class="b-arr" aria-hidden="true">›</span></a></li>`
    : `<li class="d${u.depth} grp">${esc(u.title)}</li>`).join('')}</ol>`;
}
export function renderChapter(id) {
  const r = findChapter(id); if (!r) return '<p class="empty">找不到此祝福儀式。</p>';
  const { p, c } = r; const { n, title } = splitTitle(c.title);
  const all = chapters(), k = all.findIndex((x) => x.c.id === id);
  const nav = (x, lab) => (x ? `<a href="#" data-chap="${x.c.id}">${lab}${esc(splitTitle(x.c.title).title)}</a>` : '<span></span>');
  return `<p class="b-crumb"><a href="#" data-b="index">‹ 祝福禮典</a>　${esc(partTitle(p.title))}</p>` +
    `<h1 class="mtitle">${n ? `<span class="b-num">${n}</span>` : ''}${esc(title)}</h1>` +
    `<p class="b-hint">選擇要舉行的儀式：</p>${outlineHtml(c, '')}` +
    `<div class="b-prevnext">${nav(all[k - 1], '‹ ')}${nav(all[k + 1], '› ')}</div>`;
}

// ---------- one rite ----------
export function renderRite(id) {
  const r = findRite(id); if (!r) return '<p class="empty">找不到此祝福儀式。</p>';
  const c = r.c, { n, title: ctitle } = splitTitle(c.title);
  const M = riteModel(r);
  const { rites } = build(c);
  const html = [];
  if (r.note && r.note.length) html.push(`<details class="b-intro"><summary>說明</summary>${r.note.map((b) => `<p>${inl(b.t)}</p>`).join('')}</details>`);
  let i = 0;
  for (const it of M.items) {
    if (it.b) { html.push(line(it.b, i++)); continue; }
    const chips = `<div class="b-alt" role="radiogroup" aria-label="選擇經文">${it.g.map((a, k) =>
      `<button role="radio" aria-checked="${k === it.sel}" data-alt="${it.id}:${k}">${esc(a.label)}</button>`).join('')}</div>`;
    if (M.all) it.g.forEach((a, k) => { html.push(`${k ? '<p class="rub">或念：</p>' : ''}<p class="b-altlab">${esc(a.label)}</p>`); a.blocks.forEach((b) => html.push(line(b, i++))); });
    else { html.push(chips); it.g[it.sel].blocks.forEach((b) => html.push(line(b, i++))); }
  }
  const steps = [...new Set(M.items.filter((x) => x.b && x.b.k === 'h').map((x) => x.b.t))];
  const flat = allRites(), k = flat.indexOf(r);
  const nav = (x, lab) => (x ? `<a href="#" data-rite="${x.id}">${lab}${esc(x.title === '祝福儀式' || x.rank === 2 && x.title.length < 5 ? splitTitle(x.c.title).title + '・' + x.title : x.title)}</a>` : '<span></span>');
  const sibs = rites.filter((x) => x !== r && x.parent === r.parent && x.path.join() === r.path.join());
  const minister = M.hasWho ? `<div class="row"><span>主禮</span><span class="pills">${[['ord', '司鐸／執事'], ['lay', '平信徒'], ['all', '兩者都顯示']].map(([v, l]) =>
    `<button class="pill" data-who="${v}" aria-pressed="${who() === v}">${l}</button>`).join('')}</span></div>` : '';
  const grows = M.groups.map((g) => `<div class="row"><span>${esc(g.step || '經文')}</span><span class="pills">${g.g.map((a, k) =>
    `<button class="pill" data-alt="${g.id}:${k}" aria-pressed="${k === g.sel}">${esc(a.label)}</button>`).join('')}</span></div>`).join('');
  const sum = [M.hasWho ? (who() === 'lay' ? '平信徒主禮' : who() === 'all' ? '兩種主禮' : '司鐸／執事主禮') : '', M.groups.length ? `${M.groups.length} 處可選經文` : ''].filter(Boolean).join('・');
  const panel = `<details class="mpanel b-opts"><summary>選項 <small>${esc(sum || '列印・其他形式')}</small></summary>${minister}${grows}` +
    (M.groups.length ? `<label class="row"><input type="checkbox" data-b="all"${M.all ? ' checked' : ''}> 顯示所有可選經文（不作選擇）</label>` : '') +
    (sibs.length ? `<div class="row"><span>其他形式</span><span class="pills">${sibs.map((x) => `<a href="#" class="pill" data-rite="${x.id}">${esc(x.title)}</a>`).join('')}</span></div>` : '') +
    `<div class="mbtns">${M.groups.length ? '<button class="pill" data-b="reset">恢復預設</button>' : ''}<button class="pill" data-b="print">列印</button></div></details>`;
  const crumbs = [ctitle, ...r.path].filter((x, i, a) => x && x !== a[i - 1]);
  return `<p class="b-crumb"><a href="#" data-b="index">‹ 祝福禮典</a>　<a href="#" data-chap="${c.id}">${n ? n + '　' : ''}${esc(crumbs.join(' › '))}</a></p>` +
    `<h1 class="mtitle">${esc(r.title)}</h1>` + panel +
    `<div class="b-sticky"><div class="b-where"><button class="b-toc" data-b="toc" aria-label="目錄">☰</button><span class="b-here">${esc(r.title)}</span>` +
    `<span class="b-pz"><button data-b="pz" data-d="-1" aria-label="字體較小">A−</button><button data-b="pz" data-d="1" aria-label="字體較大">A＋</button></span>` +
    `<button class="b-pres" data-b="presider" aria-pressed="false">主禮模式</button></div>` +
    (steps.length > 1 ? `<nav class="b-steps" aria-label="禮儀步驟">${steps.map((s) => `<button data-step-go="${esc(s)}">${esc(s)}</button>`).join('')}</nav>` : '') + `</div>` +
    `<div class="mass b-rite" data-rid="${r.id}">${html.join('')}</div>` +
    `<div class="b-prevnext">${nav(flat[k - 1], '‹ ')}${nav(flat[k + 1], '› ')}</div>` +
    `<div class="sheet b-drawer" hidden><div class="sheet-in"><h2>${n ? n + '　' : ''}${esc(ctitle)}</h2>${outlineHtml(c, r.id)}<button class="pill wide" data-b="tocclose">關閉</button></div></div>`;
}

// ---------- behaviour ----------
const topH = () => (document.body.classList.contains('presider') ? 0 : (document.querySelector('.top')?.offsetHeight || 0));
/** step bar: go to the next heading of that step below the current reading position (else the first one) */
export function goStep(root, label) {
  const hs = [...root.querySelectorAll('[data-step]')].filter((h) => h.dataset.step === label);
  if (!hs.length) return;
  const bar = root.querySelector('.b-sticky'); const top = topH() + (bar?.offsetHeight || 0) + 4;
  const next = hs.find((h) => h.getBoundingClientRect().top > top + 40) || hs[0];
  const d = next.getBoundingClientRect().top - top;   // far away: jump at once (a long smooth scroll is slow at the altar)
  window.scrollTo({ top: window.scrollY + d, behavior: Math.abs(d) > 1.5 * window.innerHeight ? 'instant' : 'smooth' });
}
let spy = null, lock = null;
function scrollSpy(root) {
  if (spy) window.removeEventListener('scroll', spy);
  const hs = [...root.querySelectorAll('.b-rite [data-step]')], btns = [...root.querySelectorAll('[data-step-go]')];
  const here = root.querySelector('.b-here'), title = root.querySelector('h1.mtitle'), bar = root.querySelector('.b-sticky');
  if (!bar) { spy = null; return; }
  const name = here ? here.textContent : '';
  let last = null;
  spy = () => {
    if (!bar.isConnected) { window.removeEventListener('scroll', spy); return; }
    const lim = topH() + bar.offsetHeight + 60;
    let cur = null; for (const h of hs) { if (h.getBoundingClientRect().top <= lim) cur = h; else break; }
    const st = cur ? cur.dataset.step : '';
    const off = title && title.getBoundingClientRect().bottom < topH();
    bar.classList.toggle('stuck', !!off);
    if (st === last) return; last = st;
    btns.forEach((b) => { const on = b.dataset.stepGo === st; b.setAttribute('aria-current', on ? 'step' : 'false'); if (on) b.scrollIntoView({ block: 'nearest', inline: 'center' }); });
    if (here) here.innerHTML = esc(name) + (st ? `<b>・${esc(st)}</b>` : '');
  };
  window.addEventListener('scroll', spy, { passive: true }); spy();
}
async function wake(on) {
  try { if (on && navigator.wakeLock) lock = await navigator.wakeLock.request('screen'); else if (lock) { await lock.release(); lock = null; } } catch { lock = null; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && document.body.classList.contains('presider')) wake(true); });
function page(dir) { window.scrollBy({ top: dir * (window.innerHeight - topH() - 110), behavior: 'smooth' }); }
let hinted = false;
function presider(on) {
  const was = document.body.classList.contains('presider');
  document.body.classList.toggle('presider', on);
  if (on && !was && !hinted) {   // once per session: how to turn the page
    hinted = true; const t = document.createElement('div'); t.className = 'p-hint'; t.textContent = '輕按畫面右邊翻下一頁，左邊翻上一頁';
    document.body.appendChild(t); setTimeout(() => t.classList.add('out'), 2600); setTimeout(() => t.remove(), 3200);
  }
  document.querySelectorAll('[data-b="presider"]').forEach((b) => { b.setAttribute('aria-pressed', on); b.textContent = on ? '✕ 結束主禮模式' : '主禮模式'; });
  wake(on);
}
document.addEventListener('keydown', (e) => {
  if (!document.body.classList.contains('presider') || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  if (['ArrowDown', 'ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); page(1); }
  if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); page(-1); }
  if (e.key === 'Escape') presider(false);
});

/** wire a rendered blessings view. ctx: { open(view), rerender() } */
export function bindBlessings(el, ctx) {
  const rite = el.querySelector('.b-rite')?.dataset.rid || '';
  el.querySelectorAll('[data-chap]').forEach((a) => a.onclick = (e) => { e.preventDefault(); ctx.open(chapterTarget(a.dataset.chap)); });
  el.querySelectorAll('[data-rite]').forEach((a) => a.onclick = (e) => { e.preventDefault(); pendingFind = a.dataset.find || ''; ctx.open({ rite: a.dataset.rite }); });
  el.querySelectorAll('[data-step-go]').forEach((x) => x.onclick = () => goStep(el, x.dataset.stepGo));
  el.querySelectorAll('[data-b="index"]').forEach((x) => x.onclick = (e) => { e.preventDefault(); ctx.open(null); });
  el.querySelectorAll('[data-b="print"]').forEach((x) => x.onclick = () => window.print());
  const keep = () => { const y = window.scrollY; ctx.rerender(); window.scrollTo(0, y); };
  el.querySelectorAll('[data-alt]').forEach((x) => x.onclick = () => {
    const [g, k] = x.dataset.alt.split(':'); const o = optsOf(rite); o.alt = { ...o.alt, [g]: +k }; store.set('bopt.' + rite, o);
    const pos = x.getBoundingClientRect().top; ctx.rerender();
    const y = document.querySelector(`#office .b-rite [data-alt="${g}:${k}"]`); if (y && x.closest('.b-rite')) window.scrollBy(0, y.getBoundingClientRect().top - pos);
  });
  el.querySelectorAll('[data-who]').forEach((x) => x.onclick = () => { store.set('bwho', x.dataset.who); keep(); });
  const all = el.querySelector('[data-b="all"]'); if (all) all.onchange = () => { const o = optsOf(rite); o.all = all.checked; store.set('bopt.' + rite, o); keep(); };
  const rs = el.querySelector('[data-b="reset"]'); if (rs) rs.onclick = () => { store.set('bopt.' + rite, null); keep(); };
  const pan = el.querySelector('details.b-opts');
  if (pan) { pan.open = !!store.get('bOptsOpen', false); pan.addEventListener('toggle', () => store.set('bOptsOpen', pan.open)); }
  const dr = el.querySelector('.b-drawer');
  if (dr) {
    el.querySelectorAll('[data-b="toc"]').forEach((x) => x.onclick = () => { dr.hidden = false; dr.querySelector('.cur')?.scrollIntoView({ block: 'center' }); });
    el.querySelectorAll('[data-b="tocclose"]').forEach((x) => x.onclick = () => { dr.hidden = true; });
    dr.onclick = (e) => { if (e.target === dr) dr.hidden = true; };
  }
  el.querySelectorAll('[data-b="presider"]').forEach((x) => x.onclick = () => presider(!document.body.classList.contains('presider')));
  // type size in presider mode (shared by the three books)
  el.querySelectorAll('[data-b="pz"]').forEach((x) => x.onclick = () => {
    const v = Math.round(Math.max(1, Math.min(1.8, store.get('pz', 1.25) + 0.1 * Number(x.dataset.d))) * 100) / 100;
    store.set('pz', v); document.documentElement.style.setProperty('--pz', v);
  });
  const body = el.querySelector('.b-rite');
  if (body) body.onclick = (e) => {
    if (!document.body.classList.contains('presider') || e.target.closest('button, a, summary, input')) return;
    const x = e.clientX / window.innerWidth; if (x > 0.6) page(1); else if (x < 0.4) page(-1);
  };
  if (!body && document.body.classList.contains('presider')) presider(false);
  else presider(document.body.classList.contains('presider'));
  scrollSpy(el);
  if (body && pendingFind) setTimeout(() => revealFind(el), 0);
}

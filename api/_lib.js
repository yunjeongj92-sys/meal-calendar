// 공용 함수: 학교 게시판 읽기 + Upstash Redis 캐시
const BASE = "https://school.gyo6.net";
const LIST = BASE + "/gumiwondang/na/ntt/selectNttList.do?mi=186606&bbsId=161809";
const INFO = n => `${BASE}/gumiwondang/na/ntt/selectNttInfo.do?mi=186606&bbsId=161809&nttSn=${n}`;
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; GumiWondangMealCalendar/1.0)", "Accept-Language": "ko" };

const RURL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const RTOK = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

async function redis(args) {
  if (!RURL || !RTOK) return null;
  try {
    const r = await fetch(RURL, { method: "POST", headers: { Authorization: `Bearer ${RTOK}` }, body: JSON.stringify(args) });
    const j = await r.json();
    return j.result ?? null;
  } catch { return null; }
}

async function cached(key, ttl, fn) {
  const hit = await redis(["GET", key]);
  if (hit) { try { return JSON.parse(hit); } catch {} }
  const value = await fn();
  await redis(["SET", key, JSON.stringify(value), "EX", ttl]);
  return value;
}

const pad = n => String(n).padStart(2, "0");
const abs = p => (p.startsWith("http") ? p : BASE + p);

// "12월 10일 목요일" + 등록일 "2026.12.10" -> "2026-12-10" (요일로 연도 보정)
function inferDate(title, reg) {
  const m = title.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*([월화수목금토일])?/);
  if (!m) return null;
  const mo = +m[1], d = +m[2];
  const wd = m[3] ? "일월화수목금토".indexOf(m[3]) : -1;
  const ry = +String(reg).slice(0, 4) || new Date().getFullYear();
  let y = ry;
  if (wd >= 0) {
    for (const c of [ry, ry - 1, ry + 1]) {
      if (new Date(Date.UTC(c, mo - 1, d)).getUTCDay() === wd) { y = c; break; }
    }
  }
  return `${y}-${pad(mo)}-${pad(d)}`;
}

function parseList(html) {
  const items = [];
  const parts = html.split(/<li>\s*<a href="javascript:selectNttInfo/).slice(1);
  for (const seg of parts) {
    const n = (seg.match(/\('(\d+)'\)/) || [])[1];
    const title = ((seg.match(/title="([^"]*)"/) || [])[1] || "").trim();
    const thumb = (seg.match(/url\(([^)]+)\)/) || [])[1];
    const reg = (seg.match(/<span class="date">\s*([\d.]+)/) || [])[1] || "";
    const date = inferDate(title, reg);
    if (n && date) items.push({ date, n, t: thumb ? abs(thumb.replace(/['"]/g, "")) : "" });
  }
  const total = +((html.match(/<\/strong>\s*\/\s*(\d+)\s*페이지/) || [])[1] || 1);
  return { items, total };
}

async function fetchPage(page, method = "GET") {
  const q = new URLSearchParams({ currPage: String(page), listCo: "54" }).toString();
  const r = method === "GET"
    ? await fetch(LIST + "&" + q, { headers: { ...HEADERS, Referer: LIST } })
    : await fetch(LIST, {
        method: "POST",
        headers: { ...HEADERS, "Content-Type": "application/x-www-form-urlencoded", Referer: LIST },
        body: q + "&mi=186606&bbsId=161809",
      });
  const html = await r.text();
  if (!r.ok) throw new Error(`게시판 응답 오류 ${r.status} (${method})`);
  return html;
}

async function buildIndex(maxPages = 14) {
  let method = "GET", html = await fetchPage(1, "GET"), first = parseList(html);
  if (!first.items.length) { method = "POST"; html = await fetchPage(1, "POST"); first = parseList(html); }
  if (!first.items.length) {
    const snip = html.replace(/\s+/g, " ").slice(0, 200);
    throw new Error(`게시판에서 글을 찾지 못했어요. 응답 길이 ${html.length}자, 앞부분: ${snip}`);
  }
  const last = Math.min(first.total, maxPages);
  let all = first.items;
  for (let p = 2; p <= last; p += 4) {
    const batch = [];
    for (let q = p; q < p + 4 && q <= last; q++) batch.push(fetchPage(q, method).then(h => parseList(h).items));
    (await Promise.all(batch)).forEach(a => (all = all.concat(a)));
  }
  const dates = {};
  for (const it of all) {
    (dates[it.date] ||= []);
    if (!dates[it.date].some(x => x.n === it.n)) dates[it.date].push({ n: it.n, t: it.t });
  }
  return { dates, updated: new Date().toISOString() };
}

async function fetchDetail(n) {
  const r = await fetch(INFO(n), { headers: HEADERS });
  if (!r.ok) throw new Error("글 응답 오류 " + r.status);
  const html = await r.text();
  const block = ((html.split('slider-view">')[1] || "").split("</div>")[0]) || "";
  const images = [...block.matchAll(/src="([^"]+)"/g)].map(m => m[1]).filter(s => s.includes("/upload/")).map(abs);
  const title = ((html.match(/<h3>([^<]+)<\/h3>/) || [])[1] || "").trim();
  return { title, images, url: INFO(n) };
}

module.exports = { cached, buildIndex, fetchDetail };

#!/usr/bin/env node
// 종목 전체 목록 생성기 — 검색용 이름·코드 목록만 만든다.
//   node scripts/build-listings.mjs          # kr + us
//   node scripts/build-listings.mjs us       # 하나만
// Node 20+, 외부 의존성 없음 (내장 fetch, TextDecoder('euc-kr')).
// 한 쪽 원천이 실패하면 그 파일은 건드리지 않고(기존 파일 유지) 0 이 아닌 코드로 끝난다.

import { writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "src/data/listings");

export const KRX_URLS = {
  KS: "https://kind.krx.co.kr/corpgeneral/corpList.do?method=download&searchType=13&marketType=stockMkt",
  KQ: "https://kind.krx.co.kr/corpgeneral/corpList.do?method=download&searchType=13&marketType=kosdaqMkt",
};
export const NASDAQ_URLS = {
  nasdaq: "https://www.nasdaqtrader.com/dynamic/SymDir/nasdaqlisted.txt",
  other: "https://www.nasdaqtrader.com/dynamic/SymDir/otherlisted.txt",
};

async function get(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url} → HTTP ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
}

// ── KRX KIND: EUC-KR HTML 표 ────────────────────────────────────────────────
const stripTags = (s) =>
  s.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();

export function parseKrx(html, m) {
  const rows = [...html.matchAll(/<tr[\s\S]*?<\/tr>/gi)].map((x) =>
    [...x[0].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((c) => stripTags(c[1])),
  );
  const head = rows.find((r) => r.includes("회사명") && r.includes("종목코드"));
  if (!head) throw new Error("KRX 표에서 회사명/종목코드 머리글을 찾지 못함");
  const iN = head.indexOf("회사명"), iC = head.indexOf("종목코드");
  const out = [];
  for (const r of rows) {
    if (r === head) continue;
    const n = r[iN], raw = (r[iC] || "").trim();
    if (!n || !raw) continue;
    const c = /^\d+$/.test(raw) ? raw.padStart(6, "0") : raw;
    if (!/^[0-9A-Z]{6}$/.test(c)) continue;
    out.push({ c, n, m });
  }
  return out;
}

async function buildKr() {
  const all = [];
  for (const [m, url] of Object.entries(KRX_URLS)) {
    const html = new TextDecoder("euc-kr").decode(await get(url));
    const rows = parseKrx(html, m);
    if (rows.length < 100) throw new Error(`KRX ${m}: ${rows.length}행 — 비정상`);
    all.push(...rows);
  }
  all.sort((a, b) => (a.c < b.c ? -1 : a.c > b.c ? 1 : 0));
  return all;
}

// ── NASDAQ Trader: 파이프 구분 ──────────────────────────────────────────────
export function cleanName(name) {
  let n = name.trim().replace(/\s+/g, " ");
  n = n.replace(/ - Class ([A-Z]) (Common Stock|Ordinary Shares?|Common Shares?)\b.*$/i, " Class $1");
  // 회사명 뒤 증권 설명을 그 자리부터 끝까지 잘라 낸다 (대소문자 무시).
  const cut = / (- )?(Common Stock|Common Shares?|Ordinary Shares?|American Deposit[ao]ry Shares?)\b/i;
  const m = cut.exec(n);
  if (m && m.index > 0) n = n.slice(0, m.index);
  return n.replace(/[\s,\-]+$/, "").trim();
}

export function yahooSymbol(s) {
  return s.trim().replace(/[. ]/g, "-");
}

const SKIP_NAME = /( Warrants?\b| Rights?\b| Units?\b)/i;

export function parsePipe(text, kind) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  const head = lines.shift().split("|");
  const col = (k) => {
    const i = head.indexOf(k);
    if (i < 0) throw new Error(`${kind}: 열 ${k} 없음`);
    return i;
  };
  const iS = col(kind === "nasdaq" ? "Symbol" : "ACT Symbol");
  const iN = col("Security Name"), iT = col("Test Issue"), iE = col("ETF");
  const iX = kind === "other" ? col("Exchange") : -1;
  const out = [];
  for (const l of lines) {
    if (l.startsWith("File Creation Time")) continue;
    const f = l.split("|");
    if (f[iT] === "Y") continue;
    const raw = f[iS] || "";
    if (!raw || raw.includes("$")) continue;
    if (SKIP_NAME.test(f[iN] || "")) continue;
    out.push({
      s: yahooSymbol(raw),
      n: cleanName(f[iN] || ""),
      x: kind === "nasdaq" ? "Q" : f[iX],
      e: f[iE] === "Y" ? 1 : 0,
    });
  }
  return out;
}

async function buildUs() {
  const dec = new TextDecoder("utf-8");
  const rows = [
    ...parsePipe(dec.decode(await get(NASDAQ_URLS.nasdaq)), "nasdaq"),
    ...parsePipe(dec.decode(await get(NASDAQ_URLS.other)), "other"),
  ];
  const seen = new Map();
  for (const r of rows) if (!seen.has(r.s)) seen.set(r.s, r);
  return [...seen.values()].sort((a, b) => (a.s < b.s ? -1 : a.s > b.s ? 1 : 0));
}

// 한 줄에 한 항목 — 압축이되 git diff 가 읽힌다.
const toJson = (rows) => "[\n" + rows.map((r) => JSON.stringify(r)).join(",\n") + "\n]\n";

async function main() {
  const want = process.argv.slice(2);
  const pick = want.length ? want : ["kr", "us"];
  await mkdir(OUT, { recursive: true });
  let failed = 0;
  for (const k of pick) {
    try {
      const rows = k === "kr" ? await buildKr() : await buildUs();
      await writeFile(path.join(OUT, `${k}.json`), toJson(rows));
      const split = k === "kr"
        ? `KS ${rows.filter((r) => r.m === "KS").length} / KQ ${rows.filter((r) => r.m === "KQ").length}`
        : `주식 ${rows.filter((r) => !r.e).length} / ETF ${rows.filter((r) => r.e).length}`;
      console.log(`${k}.json: ${rows.length}행 (${split}) @ ${new Date().toISOString()}`);
    } catch (e) {
      failed++;
      console.error(`${k}: 실패 — ${e.message} (기존 파일 유지)`);
    }
  }
  process.exit(failed ? 1 : 0);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();

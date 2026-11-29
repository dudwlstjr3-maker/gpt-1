/**
 * 상장 종목 전체 목록 (2026-11-28 사용자: "종목들도 다 넣어줘" → '상장 종목 전부').
 *
 * 미국: NASDAQ Trader 종목 목록(나스닥 · 뉴욕 · 아메리칸 · 아르카 등, 주식 · ETF).
 * 한국: 아직 없다 — KRX KIND 가 자동 내려받기를 막아(403) 정식 경로(공공데이터 API 또는 직접 받은 파일)를 기다린다.
 *       그때까지 한국은 카탈로그 종목을 이름으로, 그 밖은 6자리 코드(005930)로 찾는다.
 * 이름 · 코드만 담은 사실 목록이다 — 출처 · 받은 날 · 다시 만드는 법은 src/data/listings/README.md, 만드는 스크립트는
 * scripts/build-listings.mjs. 시세는 여기 없다. 차트는 고른 코드로 /api/ta 가 받는다.
 *
 * 목록이 수천 줄이라 화면에 통째로 보내지 않고 서버에서 찾아 앞의 몇 개만 돌려준다(/api/ta/search).
 */

import usList from '@/data/listings/us.json';
import { taAssets } from '@/lib/taAssets';
import { taSearch } from '@/lib/ta.mjs';
import { YAHOO_SYMBOL } from '@/server/adapters/live/providers/yahoo';

interface UsRow { s: string; n: string; x: string; e: 0 | 1 }

/** 찾기 결과 한 줄 — 목록 항목이면 id 로, 아니면 code 로 고른다 */
export interface ListingHit {
  /** 카탈로그 항목이면 그 id, 목록 종목이면 null */
  id: string | null;
  name: string;
  code: string;
  market: 'us' | 'kr';
  /** 이름 아래 작은 글 — '코스피 · 005930', 'ETF · SPY' */
  sub: string;
}

const US_EXCHANGE: Record<string, string> = { Q: '나스닥', N: '뉴욕', A: '아메리칸', P: '아르카', Z: 'Cboe', V: 'IEX' };

let cache: { all: (ListingHit & { id: string })[]; byCode: Map<string, ListingHit> } | null = null;

function build() {
  if (cache) return cache;
  const all: (ListingHit & { id: string })[] = [];
  const byCode = new Map<string, ListingHit>();
  const catalog = new Map<string, ListingHit & { id: string }>();
  // 카탈로그(한글 이름 · 소수 자리 · DEMO 값이 있는 항목)가 먼저 — 같은 종목이 목록에 또 있으면 카탈로그 것으로 고른다
  for (const item of taAssets()) {
    const yahoo = YAHOO_SYMBOL[item.id]?.replace(/\.(KS|KQ)$/, '') ?? item.symbol;
    const hit = { id: item.id, name: item.name, code: item.symbol, market: item.market as 'us' | 'kr', sub: item.symbol };
    all.push(hit);
    for (const k of [item.symbol.toUpperCase(), yahoo.toUpperCase()]) { catalog.set(k, hit); byCode.set(k, { ...hit }); }
  }
  // 목록 줄 — 카탈로그에 있는 종목이면 그 목록 이름(영어 등)을 카탈로그 항목의 또 다른 이름으로만 둔다 ('apple' → 애플)
  const add = (code: string, name: string, market: 'us' | 'kr', sub: string) => {
    const cat = catalog.get(code.toUpperCase());
    if (cat) {
      if (name !== cat.name) all.push({ ...cat, name, sub: cat.sub });
      return;
    }
    all.push({ id: `${market}:${code}`, name, code, market, sub });
    byCode.set(code.toUpperCase(), { id: null, name, code, market, sub });
  };
  for (const r of usList as UsRow[]) add(r.s, r.n, 'us', `${r.e ? 'ETF' : US_EXCHANGE[r.x] ?? '미국'} · ${r.s}`);
  cache = { all, byCode };
  return cache;
}

/**
 * 이름 · 초성 · 코드로 찾기 — 카탈로그와 같은 순서 규칙(taSearch). 카탈로그 항목은 id, 목록 종목은 id 없이 code.
 * 같은 종목이 두 이름으로 걸리면(한글 · 영어) 한 번만, 카탈로그의 한글 이름으로.
 */
export function searchListings(query: string, limit = 8): ListingHit[] {
  const { all } = build();
  const out: ListingHit[] = [];
  const seen = new Set<string>();
  for (const h of taSearch(query, all, limit * 3)) {
    const isCat = !h.id.includes(':');
    const key = isCat ? `id:${h.id}` : `code:${h.code}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const name = isCat ? byIdName(h.id) ?? h.name : h.name;
    out.push({ id: isCat ? h.id : null, name, code: h.code, market: h.market, sub: h.sub });
    if (out.length >= limit) break;
  }
  return out;
}

function byIdName(id: string): string | null {
  return taAssets().find((x) => x.id === id)?.name ?? null;
}

/** 코드로 목록 이름 — 차트 머리에 한글 이름을 쓰려고(Yahoo 는 영어 이름을 준다). 없으면 null */
export function listingName(code: string): string | null {
  return build().byCode.get(code.toUpperCase())?.name ?? null;
}

/** 목록 크기 — 화면 · 검증기가 '전부' 인지 본다 */
export function listingCounts(): { kr: number; us: number } {
  return { kr: 0, us: (usList as UsRow[]).length };
}

/**
 * 종목 찾기 (2026-11-28) — 카탈로그 + 상장 종목 전체(src/server/listings.ts)에서 이름 · 초성 · 코드로.
 *
 *   GET /api/ta/search?q=삼성      → { hits: [{ id, name, code, market, sub }], counts: { kr, us } }
 *
 * 목록은 사실(이름 · 코드)만이라 DEMO · LIVE 가 같다. 고른 뒤 봉은 /api/ta 가 받는다 —
 * DEMO 는 카탈로그 밖의 코드를 지어내지 않고 그렇다고 말한다.
 */

import { NextRequest, NextResponse } from 'next/server';
import { searchListings, listingCounts } from '@/server/listings';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get('q') ?? '').slice(0, 30);
  const hits = q.trim() ? searchListings(q, 8) : [];
  return NextResponse.json({ hits, counts: listingCounts() }, { headers: { 'cache-control': 'public, max-age=300' } });
}

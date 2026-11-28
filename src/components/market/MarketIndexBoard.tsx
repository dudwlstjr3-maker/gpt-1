'use client';

/**
 * 시장 지수 판 — 미국 · 한국의 시장 전체를 재는 값들. (크립토는 2026-11-26 뺐다)
 *
 * 홈 '시장 지수' 판의 아래쪽이다 (2026-11-28 — '지수' 탭을 홈에 합쳤다, GPT 시안 #24). 제목은 화면 쪽에서 그린다.
 *
 * 왜 따로 떼어 놨나.
 *  - 지수는 종목과 성격이 다르다. 살 수 있는 물건이 아니라 시장의 온도계다.
 *    홈의 "관심 가격과 주요 지수" 안에서는 삼성전자 옆에 KOSPI 가 붙어 섞였다.
 *  - 시장 탭을 없앤 뒤로 지수 목록을 찾아 들어갈 자리가 마땅치 않았다.
 *
 * 세 시장을 한 화면에 나란히 쌓는다. 고르게 하지 않는다 — 지수는 다 합쳐도
 * 열네 개라 한 번에 훑는 편이 빠르고, 미국이 빠졌는지 한국이 빠졌는지도 바로 보인다.
 *
 * 어떤 지수가 있는지는 카탈로그에 적혀 있고 값만 받아 온다. 그래서 목록·이름·기준점은
 * 값이 오기 전에도 그대로 서 있고, 값 자리에만 빈 칸이 뜬다. 통째로 회색 덩어리가
 * 됐다가 갑자기 바뀌면 무엇을 기다리는지 알 수 없다.
 */

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useData } from '@/components/providers/DataProvider';
import { Notice, Skeleton } from '@/components/ui/States';
import { Badge, StatusLine } from '@/components/ui/Badge';
import { Sparkline } from '@/components/charts/Sparkline';
import { useFormatter } from '@/components/market/useFormatter';
import { indicesFor, type CatalogItem } from '@/lib/catalog';
import { DESK_BOARD_MARKETS, DESK_BOARD_SORTS, deskSort } from '@/lib/desk.mjs';
import { formatKstTime, NO_VALUE } from '@/lib/format';
import { INDEX_MARKET_IDS, MARKET_IDS, MARKET_LABEL, type MarketId, type Quote } from '@/types';

/** 시장마다 "이 목록이 무엇인지" 한 줄. 크립토는 공식 지수가 없다는 사실을 밝힌다. */
const GROUP_NOTE: Record<MarketId, string> = {
  us: '뉴욕 증시 전체를 재는 지수와 변동성 · 달러 지수입니다.',
  kr: '유가증권 · 코스닥 시장을 재는 지수입니다. 한국은 심리 점수를 낼 만큼의 무료 데이터가 없어 지수만 둡니다.',
  crypto:
    'KOSPI 나 S&P 500 같은 공식 지수는 크립토에 없습니다. 대신 시장 전체 크기를 재는 값들을 놓았습니다.',
};

/**
 * 지수 한 줄 (2026-11-28 GPT 시안) — 이름 · 기호 | 추이 | 현재가 · 등락률. 지연 · 기준 시각 · 기준점은 '지수 정보' 를 펼쳐 본다.
 * 값이 아직 없으면 이름만 세워 두고 숫자 자리를 비운다. 받지 못한 까닭은 그 줄에서 밝힌다 — 0 으로 채우거나 줄을 지우지 않는다.
 */
function IndexRow({
  item,
  quote,
  loading,
}: {
  item: CatalogItem;
  quote: Quote | null;
  loading: boolean;
}) {
  const f = useFormatter();
  const dir = quote ? f.direction(quote) : 'none';
  const color = f.color(dir);
  const hasValue = quote !== null && quote.price !== null;
  const delay = quote?.meta.sources[0]?.delayMinutes ?? null;

  const main = (
    <>
      <div className="quote-name">
        <strong>{item.name}</strong>
        <small className="tnum">{item.symbol}</small>
      </div>
      <div className="quote-spark">
        {hasValue ? (
          <Sparkline
            points={quote.spark}
            width={56}
            height={22}
            fill={false}
            color={color === 'var(--muted-fg)' ? 'var(--accent)' : color}
            ariaLabel={`${item.name} 최근 추이`}
          />
        ) : null}
      </div>
      <div className="quote-value">
        {loading && !quote ? (
          <Skeleton className="ml-auto h-[30px] w-[62px] rounded-md" />
        ) : (
          <>
            <strong className="tnum">{hasValue ? f.price(quote) : NO_VALUE}</strong>
            <small className="tnum" style={{ color: hasValue ? color : 'var(--warn)' }}>
              {hasValue ? (
                <>
                  <span aria-hidden="true">{f.glyph(dir)}</span> {f.changePct(quote)}
                </>
              ) : (
                '—'
              )}
            </small>
          </>
        )}
      </div>
    </>
  );

  return (
    <li className="quote-row">
      {quote ? (
        <Link
          href={`/asset/${item.id}`}
          className="quote-main"
          aria-label={`${item.name} ${hasValue ? `${f.price(quote)} ${f.srChange(quote)}` : '값 없음'}`}
        >
          {main}
        </Link>
      ) : (
        <div className="quote-main">{main}</div>
      )}
      {!loading && !hasValue ? <p style={{ color: 'var(--warn)' }}>{quote?.unavailableReason ?? '값을 받지 못했습니다.'}</p> : null}
      {quote ? <StatusLine freshness={quote.meta.freshness} delayMinutes={delay} /> : null}
      <details>
        <summary>지수 정보</summary>
        {quote ? <p>기준 시각 · {formatKstTime(quote.meta.asOf)}</p> : null}
        {/* 기준점 — "3,714" 라는 숫자는 언제를 100 으로 놓았는지 알아야 읽힌다 */}
        {item.baseline ? <p>{item.baseline}</p> : null}
      </details>
    </li>
  );
}

export function MarketIndexBoard() {
  const { snapshot, refresh } = useData();
  const section = snapshot?.sections.quotes ?? null;
  const loading = section === null || section.status === 'loading';
  const failed = section !== null && (section.status === 'error' || section.data === null);
  // 전체 · 국내 · 미국, 기본순 · 상승률순 · 하락률순 (2026-11-28 GPT 시안)
  const [only, setOnly] = useState<string>('all');
  const [sort, setSort] = useState<string>('default');

  /** 목록은 카탈로그가 정하고, 값은 받아 온 것을 붙인다 */
  const groups = useMemo(() => {
    const data = section?.data ?? null;
    return INDEX_MARKET_IDS.filter((m) => only === 'all' || only === m).map((m) => {
      const byId = new Map((data?.[m] ?? []).map((q) => [q.id, q]));
      const items = deskSort(indicesFor(m), sort, (id) => byId.get(id)?.changePct ?? null);
      return {
        market: m,
        rows: items.map((c) => ({ item: c, quote: byId.get(c.id) ?? null })),
      };
    });
  }, [section, only, sort]);

  return (
    <>
      <div className="quote-tools">
        <div role="group" aria-label="시장 선택">
          {DESK_BOARD_MARKETS.map(([k, label]) => (
            <button key={k} type="button" data-board-market={k} aria-pressed={only === k} onClick={() => setOnly(k)}>
              {label}
            </button>
          ))}
        </div>
        <select aria-label="시장별 시세 정렬" data-board-sort value={sort} onChange={(e) => setSort(e.target.value)}>
          {DESK_BOARD_SORTS.map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {failed ? (
        <div className="mt-3">
          <Notice tone="danger">
            {section?.error ?? '지수 값을 받지 못했습니다.'}{' '}
            <button type="button" onClick={refresh} className="font-semibold underline">
              다시 시도
            </button>
          </Notice>
        </div>
      ) : null}

      <div className="quote-grid">
        {groups.map((g) => (
          <section key={g.market} aria-labelledby={`idx-${g.market}`} className="quote-board">
            <header>
              <h2 id={`idx-${g.market}`}>{MARKET_LABEL[g.market]}</h2>
              {/* 한국은 심리 점수를 낼 수 없어 시장 화면이 없다. 없는 곳으로 가는 문을 그리지 않는다. */}
              {MARKET_IDS.includes(g.market) ? (
                <Link href={`/market/${g.market}`} className="tap shrink-0 hover:underline">
                  시장 화면 →
                </Link>
              ) : null}
            </header>
            <p className="quote-note">{GROUP_NOTE[g.market]}</p>
            <div className="quote-columns" aria-hidden="true">
              <span>지수명</span>
              <span>추이</span>
              <span>현재가 · 등락률</span>
            </div>
            <ul>
              {g.rows.map((r) => (
                <IndexRow key={r.item.id} item={r.item} quote={r.quote} loading={loading} />
              ))}
            </ul>
          </section>
        ))}
      </div>

      <section aria-labelledby="idx-help" className="mt-5">
        <div className="card p-3">
          <h2 id="idx-help" className="text-[13px] font-bold text-fg-strong">
            지수 숫자를 읽는 법
          </h2>
          <ul className="mt-2 space-y-2 text-[12.5px] leading-relaxed break-keep text-muted">
            <li>
              <span className="font-semibold text-fg">기준점부터 봅니다. </span>
              KOSPI 는 1980년 1월 4일의 한국 증시를 100 으로 놓고 잰 값입니다. 지금 3,700 이라면 그때의 37배라는
              뜻입니다. 기준이 다른 지수끼리 숫자를 직접 견주는 것은 뜻이 없습니다.
            </li>
            <li>
              <span className="font-semibold text-fg">변동성 지수는 방향이 반대입니다. </span>
              VIX · VKOSPI 는 오를수록 시장이 불안하다는 뜻입니다. 기준 시점 없이 예상 변동폭을 연율 % 로 나타냅니다.
            </li>
            <li>
              <span className="font-semibold text-fg">지수는 살 수 있는 물건이 아닙니다. </span>
              시장을 재는 눈금이라서, 실제로 사고파는 것은 그 지수를 따라가도록 만든 상품입니다.
            </li>
          </ul>
          <p className="mt-2 border-t border-border pt-2 text-[11.5px] leading-relaxed break-keep text-subtle">
            지수마다 산출 기관과 방식이 다릅니다. 이 화면은 값을 받아 그대로 보여줄 뿐, 다시 계산하지 않습니다.
          </p>
        </div>
      </section>

      {snapshot?.mode === 'DEMO' ? (
        <div className="mt-3">
          <Badge tone="demo" size="xs">
            DEMO 샘플 값
          </Badge>
        </div>
      ) : null}
    </>
  );
}

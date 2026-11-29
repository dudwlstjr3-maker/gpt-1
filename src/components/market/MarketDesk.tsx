'use client';

/**
 * 홈 — '시장 지수' 판 (2026-11-28, GPT 시안 #24 을 실제 앱으로).
 *
 * 위: 미국 쫄탐지수 한 장(점수 · 구간 · 막대 · 전일 / 1주 / 1개월 대비, 뒤에 얼음 · 불)과 최근 1년 흐름.
 *     '지수 분석 보기' 를 누르면 심리 상세의 기여도 · 추이 · 구성요소가 이 자리에서 펼쳐진다(FngFactors).
 * 아래: 시장별 시세(전체 · 국내 · 미국, 등락률순).
 *
 * 미리보기(template.html viewIndices)와 같은 마크업 · 같은 CSS(src/app/desk.css) · 같은 계산(src/lib/desk.mjs).
 * 값이 없으면 0 이 아니라 '—' 와 까닭. 매매를 권하지 않는다.
 */

import { useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { useData } from '@/components/providers/DataProvider';
import { scoreColor } from '@/lib/scale';
import { formatSigned } from '@/lib/format';
import { DESK_CHART, DESK_TEXT, deskExtent, deskFrostSvg, deskHistory, deskNearest, deskWeather } from '@/lib/desk.mjs';
import { FngFactors } from '@/components/market/FngFactors';
import { MarketIndexBoard } from '@/components/market/MarketIndexBoard';
import { useFngDetail } from '@/components/market/useFngDetail';
import { SkeletonCard } from '@/components/ui/States';

const pointDate = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' });
const axisDate = (t: number) => new Date(t).toISOString().slice(0, 10).replaceAll('-', '.');

/** 얼음 결정 그림은 한 번만 만든다 — 같은 입력이면 같은 그림 */
const FROST = { __html: deskFrostSvg() };

function Weather({ score }: { score: number | null }) {
  const kind = deskWeather(score);
  if (!kind || score === null) return null;
  const style = { '--extent': deskExtent(score) } as CSSProperties;
  if (kind === 'frost') return <div className="home-weather" aria-hidden="true" style={style} dangerouslySetInnerHTML={FROST} />;
  return (
    <div className="home-weather" aria-hidden="true" style={style}>
      <div className="hearth-window">
        <video autoPlay muted loop playsInline preload="auto" src="/climate/fire.webm" />
      </div>
    </div>
  );
}

/** 최근 1년 흐름 — 누르거나 가리킨 날의 값을 점과 꼬리표로 */
function History({ points, first, last }: NonNullable<ReturnType<typeof deskHistory>>) {
  const [active, setActive] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const line = points.map((p) => `${p.x},${p.y}`).join(' ');
  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const r = svgRef.current?.getBoundingClientRect();
    if (!r || !r.width) return;
    setActive(deskNearest(points, ((e.clientX - r.left) / r.width) * DESK_CHART.w));
  };
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === 'Escape') return setActive(null);
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const cur = active ?? points.length - 1;
    setActive(Math.max(0, Math.min(points.length - 1, cur + (e.key === 'ArrowLeft' ? -1 : 1))));
  };
  const p = active === null ? null : points[active];
  return (
    <figure>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${DESK_CHART.w} ${DESK_CHART.h}`}
        preserveAspectRatio="none"
        role="img"
        aria-label="최근 1년 미국 쫄탐지수, 0점에서 100점 척도"
        data-probe="desk"
        tabIndex={0}
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={(e) => { if (e.pointerType === 'mouse') setActive(null); }}
        onFocus={() => setActive(points.length - 1)}
        onBlur={() => setActive(null)}
        onKeyDown={onKey}
      >
        <defs>
          <linearGradient id="m-fill" x2="0" y2="1">
            <stop stopColor="var(--tone)" stopOpacity=".32" />
            <stop offset="1" stopColor="var(--tone)" stopOpacity=".02" />
          </linearGradient>
        </defs>
        <path d={`M0 4H${DESK_CHART.w} M0 54H${DESK_CHART.w} M0 104H${DESK_CHART.w}`} fill="none" stroke="var(--border)" strokeDasharray="3 5" />
        <polygon points={`0,104 ${line} ${DESK_CHART.w},104`} fill="url(#m-fill)" />
        <polyline points={line} stroke="var(--tone)" vectorEffect="non-scaling-stroke" strokeWidth="2" fill="none" />
      </svg>
      {p ? (
        <>
          <i className="point-dot" style={{ left: `${(p.x / DESK_CHART.w) * 100}%`, top: `${(p.y / DESK_CHART.h) * 100}%` }} />
          <output className="point-tip" style={{ left: `${Math.max(12, Math.min(88, (p.x / DESK_CHART.w) * 100))}%`, top: `${(p.y / DESK_CHART.h) * 100}%` }}>
            {pointDate.format(p.t)} · {p.v.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}점
          </output>
        </>
      ) : null}
      <figcaption className="market-axis">
        <span>{axisDate(first)}</span>
        <span>{axisDate(last)}</span>
      </figcaption>
    </figure>
  );
}

export function MarketDesk() {
  const { snapshot } = useData();
  const section = snapshot?.sections.fng ?? null;
  const f = (section?.data ?? []).find((x) => x.market === 'us') ?? null;
  const valid = f !== null && typeof f.score === 'number' && Number.isFinite(f.score);
  const score = valid ? Math.round(f.score as number) : null;
  // 점수를 다시 낸 시각이 바뀌면 1년 흐름 · 지수 분석도 다시 받는다 — 머리 숫자와 같은 관측을 말하게
  const { detail, error } = useFngDetail('us', f?.computedAt ?? null);
  const [open, setOpen] = useState(false);

  const hist = useMemo(() => {
    if (!detail || !f) return null;
    return deskHistory(detail.history, Date.parse(f.computedAt) || Date.now());
  }, [detail, f]);

  const trend = f?.overlayNow?.trend ?? null;
  const style = { '--tone': scoreColor(valid ? f.score : null), '--position': `${valid ? f.score : 50}%` } as CSSProperties;

  return (
    <section className="market-desk" style={style}>
      <h1>{DESK_TEXT.title}</h1>
      <div className="market-summary">
        <section className="market-reading" aria-label={DESK_TEXT.moodTitle}>
          <Weather score={score} />
          <h2>{DESK_TEXT.moodTitle}</h2>
          <div className="market-number">
            <b>{score ?? '—'}</b>
            <small>/ 100</small>
            <span className="market-stage">{valid ? f.stage?.label ?? '' : '산출 불가'}</span>
          </div>
          <div className="market-scale" aria-hidden="true">{valid ? <i /> : null}</div>
          <div className="market-ends">
            <span>극단적 공포</span>
            <span>극단적 탐욕</span>
          </div>
          {!valid && f?.unavailableReason ? <p className="market-caption">{f.unavailableReason}</p> : null}
          <dl className="market-comps">
            {([['전일', f?.deltaDay], ['1주', f?.deltaWeek], ['1개월', f?.deltaMonth]] as const).map(([label, v]) => (
              <div key={label}>
                <dt>{label} 대비</dt>
                <dd>{valid && typeof v === 'number' && Number.isFinite(v) ? `${formatSigned(v, 1)}점` : '—'}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="market-history" aria-label={DESK_TEXT.historyTitle}>
          <div className="market-chart-head">
            <h2>{DESK_TEXT.historyTitle}</h2>
            <span className="market-caption">
              {DESK_TEXT.historyRange}
              {section?.status === 'stale' ? ' · 이전 값' : ''}
            </span>
          </div>
          {hist ? (
            <History {...hist} />
          ) : error ? (
            <p className="market-caption" role="status">흐름을 받지 못했습니다: {error}</p>
          ) : detail ? (
            <p className="market-caption">{DESK_TEXT.noHistory}</p>
          ) : (
            <SkeletonCard height={120} lines={0} />
          )}
          <footer>
            <span className="market-caption">
              {trend && typeof trend.gapPct === 'number'
                ? `${trend.name} · ${trend.maDays}거래일 평균보다 ${Math.abs(trend.gapPct).toFixed(1)}% ${trend.above ? '위' : '아래'}`
                : DESK_TEXT.noTrend}
            </span>
            <button type="button" data-mood-fold="toggle" aria-expanded={open} aria-controls="home-factors" onClick={() => setOpen((x) => !x)}>
              {open ? DESK_TEXT.factorsClose : DESK_TEXT.factorsOpen}
            </button>
          </footer>
        </section>
      </div>
      <div id="home-factors">{open && detail ? <FngFactors detail={detail} market="us" /> : null}</div>
      <h2 className="board-heading">{DESK_TEXT.boardTitle}</h2>
      <MarketIndexBoard />
    </section>
  );
}

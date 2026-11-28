'use client';

/**
 * Fear & Greed 상세.
 * 점수 추이(1M/3M/1Y/3Y/10Y) · 과거 위기 시점 표식 · 대표 시장 가격과의 비교 ·
 * 구성요소 점수와 가중치 ·
 * 기여도 · 산출 방법 · 출처와 업데이트 시각 · 결측/신뢰도 설명.
 */

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { useSettings } from '@/components/providers/SettingsProvider';
import { Gauge, StageLegend } from '@/components/charts/Gauge';
import { FngFactors } from '@/components/market/FngFactors';
import { Badge, ModeBadge } from '@/components/ui/Badge';
import { SegmentedControl } from '@/components/ui/Controls';
import { ErrorState, Notice, SkeletonCard } from '@/components/ui/States';
import { formatKstFull, formatSigned, NO_VALUE } from '@/lib/format';
import { confidenceGlyph, scoreColor } from '@/lib/scale';
import { useChangeColor } from '@/components/market/useChangeColor';
import {
  CONFIDENCE_LABEL,
  MARKET_IDS,
  MARKET_LABEL,
  type DataMode,
  type FngDetail,
  type MarketId,
} from '@/types';


interface ApiResponse {
  mode: DataMode;
  scenario: string | null;
  detail: FngDetail;
}

function DeltaBox({ label, value }: { label: string; value: number | null }) {
  const c = useChangeColor();
  return (
    <div className="flex-1 rounded-lg bg-surface-2 px-2 py-2 text-center">
      <p className="text-[12px] text-muted">{label}</p>
      <p className="tnum mt-0.5 flex items-center justify-center gap-0.5 text-[13px] font-bold" style={{ color: c.color(value) }}>
        <span aria-hidden="true">{c.glyph(value)}</span>
        {value === null ? NO_VALUE : formatSigned(value, 1)}
        <span className="sr-only">{c.label(value)}</span>
      </p>
    </div>
  );
}


export default function FngDetailPage() {
  const params = useParams<{ market: string }>();
  const market = (MARKET_IDS.includes(params.market as MarketId) ? params.market : 'us') as MarketId;
  // 크립토는 앱에서 뺐다 (2026-11-26). 옛 /fng/crypto 링크는 주소까지 미국으로 바꿔 둔다 —
  // 주소는 크립토인데 화면은 미국이면 무엇을 보고 있는지 헷갈린다.
  const router = useRouter();
  useEffect(() => {
    if (params.market !== market) router.replace(`/fng/${market}${window.location.hash}`);
  }, [params.market, market, router]);
  const { settings, hydrated } = useSettings();
  const [data, setData] = useState<ApiResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/fng/${market}?scenario=${encodeURIComponent(settings.scenario)}`);
      const body = await res.json();
      if (!res.ok) throw new Error((body as { error?: string }).error ?? `HTTP ${res.status}`);
      setData(body as ApiResponse);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [market, settings.scenario]);

  useEffect(() => {
    if (!hydrated) return;
    void load();
  }, [hydrated, load]);

  const detail = data?.detail ?? null;

  /** 긴 구간에서만 쓰는 평활 — 하루치 점수는 진폭이 커서 10년을 그리면 형태가 안 보인다. */
  const SMOOTH_DAYS = 20;
  const smoothed = (pts: { t: number; v: number }[]) => {
    if (pts.length < SMOOTH_DAYS) return pts;
    const out: { t: number; v: number }[] = [];
    let sum = 0;
    for (let i = 0; i < pts.length; i += 1) {
      sum += pts[i].v;
      if (i >= SMOOTH_DAYS) sum -= pts[i - SMOOTH_DAYS].v;
      if (i >= SMOOTH_DAYS - 1) out.push({ t: pts[i].t, v: sum / SMOOTH_DAYS });
    }
    return out;
  };

  if (loading && !detail) {
    return (
      <div className="space-y-3 px-3 pt-3">
        <SkeletonCard height={160} lines={2} />
        <SkeletonCard height={200} lines={1} />
      </div>
    );
  }

  if (error && !detail) {
    return (
      <div className="px-3 pt-3">
        <ErrorState title="점수 상세를 불러오지 못했습니다" message={error} onRetry={load} />
        <Link href="/" className="mt-3 inline-block text-[13px] font-semibold text-accent">
          ← 홈으로
        </Link>
      </div>
    );
  }

  if (!detail || !data) return null;

  const unavailable = detail.score === null;

  return (
    <div className="pt-2 pb-4">
      <div className="flex items-center justify-between gap-2 px-3 pt-1">
        <div className="flex min-w-0 items-center gap-2">
          <Link href="/" aria-label="뒤로" className="tap min-w-[24px] justify-center text-muted">
            ←
          </Link>
          <h1 className="truncate text-lg font-bold text-fg-strong">{MARKET_LABEL[market]} 투자심리 상세</h1>
        </div>
        <ModeBadge mode={data.mode} />
      </div>

      {/* 시장 전환 — 고를 시장이 하나뿐이면 세우지 않는다 (크립토를 뺀 뒤로 미국 하나, 2026-11-26) */}
      {MARKET_IDS.length > 1 ? (
        <div className="mt-2 px-3">
          <SegmentedControl
            label="시장 선택"
            full
            value={market}
            onChange={(v) => {
              window.location.href = `/fng/${v}`;
            }}
            options={MARKET_IDS.map((m) => ({ value: m, label: MARKET_LABEL[m] }))}
          />
        </div>
      ) : null}

      {/* 요약 */}
      <section className="mt-5 px-3" aria-label="점수 요약">
        <div className="card mood-cover p-3" style={{ '--ink': scoreColor(detail.score) } as React.CSSProperties}>
          <div className="flex flex-col items-center gap-2 @min-[1024px]:flex-row @min-[1024px]:items-center @min-[1024px]:gap-6">
            <Gauge score={detail.score} deltaDay={detail.deltaDay} />
            <div className="w-full flex-1">
              {unavailable ? (
                <Notice tone="warn">{detail.unavailableReason}</Notice>
              ) : (
                <div className="flex gap-2">
                  <DeltaBox label="전일 대비" value={detail.deltaDay} />
                  <DeltaBox label="1주 대비" value={detail.deltaWeek} />
                  <DeltaBox label="1개월 대비" value={detail.deltaMonth} />
                </div>
              )}
              {/*
                * 여섯 줄짜리 표를 두 줄로 접었다.
                *
                * 신뢰도 · 충족률 · 신선도 · 분포 · 산식 버전 · 산출 시각이 점수와
                * 같은 비중으로 깔려 있었는데, 그 바로 아래 문장이 **그중 셋을 그대로
                * 되풀이**하고 있었다 — "데이터 충족률 100% · 신선도 100% → 신뢰도 높음".
                * 같은 말을 두 번 읽히면 둘 다 안 읽힌다.
                *
                * 남긴 기준은 하나다. **점수를 얼마나 믿을지 판단하는 데 쓰이는가.**
                *   신뢰도   → 배지로 올렸다. 색만으로 뜻이 가지 않게 기호(●●●)와 글자를 함께 둔다.
                *   충족률·신선도 → 아래 문장이 이미 말한다. 줄을 지웠다.
                *   분포·산식·시각 → 지우지는 않는다. 숫자의 출처라 따져 볼 사람에게는
                *                   필요하다. 다만 작은 글씨 한 줄로 내렸다.
                */}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Badge tone={detail.confidence === 'low' ? 'warn' : 'neutral'} size="sm">
                  <span aria-hidden="true">{confidenceGlyph(detail.confidence)}</span>
                  신뢰도 {CONFIDENCE_LABEL[detail.confidence]}
                </Badge>
                <span className="text-[12.5px] break-keep text-subtle">{detail.confidenceReason}</span>
              </div>
              <p className="tnum mt-2 text-[12px] text-subtle">
                최근 {detail.lookbackDays}일 분포 기준 · 산식 {detail.formulaVersion} ·{' '}
                {formatKstFull(detail.computedAt)} 산출
              </p>
            </div>
          </div>
          <div className="mt-3 border-t border-border pt-2">
            <StageLegend score={detail.score} />
          </div>
        </div>
      </section>

      <FngFactors detail={detail} market={market} />
    </div>
  );
}

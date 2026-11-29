'use client';

/**
 * 쫄탐지수 상세(/api/fng/[market]) 한 번 받기 — 홈 '시장 지수' 판의 1년 흐름과 '지수 분석' 이 같이 쓴다 (2026-11-28).
 * DEMO 시나리오가 바뀌면 다시 받는다. 못 받으면 error 에 까닭을 담고 detail 은 null — 빈 값을 지어내지 않는다.
 *
 * refreshKey — 스냅샷의 쫄탐지수를 낸 시각(computedAt). 스냅샷은 30초마다 새로 오는데, 점수가 다시 계산되면
 * 홈 머리 숫자만 바뀌고 1년 흐름 · 지수 분석은 처음 받은 그대로 남았다(Codex 리뷰 #28). 그 시각이 바뀌면 다시 받는다.
 * 다시 받는 동안에는 앞의 것을 그대로 둔다 — 깜빡이지 않게.
 */

import { useCallback, useEffect, useState } from 'react';
import { useSettings } from '@/components/providers/SettingsProvider';
import type { DataMode, FngDetail, MarketId } from '@/types';

export function useFngDetail(market: MarketId, refreshKey: string | null = null) {
  const { settings, hydrated } = useSettings();
  const [detail, setDetail] = useState<FngDetail | null>(null);
  const [mode, setMode] = useState<DataMode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/fng/${market}?scenario=${encodeURIComponent(settings.scenario)}`);
      const body = await res.json();
      if (!res.ok) throw new Error((body as { error?: string }).error ?? `HTTP ${res.status}`);
      setDetail((body as { detail: FngDetail }).detail);
      setMode((body as { mode: DataMode }).mode);
    } catch (e) {
      setDetail(null);
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [market, settings.scenario]);

  useEffect(() => {
    if (!hydrated) return;
    void load();
  }, [hydrated, load, refreshKey]);

  // 상세 쪽 캐시가 아직 옛 점수면(낸 시각이 다르면) 1분 뒤 다시 받는다 — 두 관측이 맞을 때까지
  useEffect(() => {
    if (!refreshKey || !detail || detail.computedAt === refreshKey) return;
    const t = window.setTimeout(() => void load(), 60_000);
    return () => window.clearTimeout(t);
  }, [detail, refreshKey, load]);

  return { detail, mode, error, loading, reload: load };
}

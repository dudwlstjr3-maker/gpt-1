'use client';

/**
 * 바닥 색을 쫄탐지수 구간에 맞춘다 (2026-11-28, GPT 시안 #24) — body[data-climate] 를 desk.css 가 칠한다.
 * 점수가 없으면 'neutral'. 그림일 뿐 매매 신호가 아니다.
 */

import { useEffect } from 'react';
import { useData } from '@/components/providers/DataProvider';
import { snapshotMood } from '@/lib/homeMood.mjs';
import { deskClimate } from '@/lib/desk.mjs';

export function ClimateBody() {
  const { snapshot } = useData();
  const mood = snapshotMood(snapshot);
  const climate = deskClimate(mood ? mood.score : null);
  useEffect(() => {
    document.body.dataset.climate = climate;
  }, [climate]);
  return null;
}

/**
 * 홈 '시장 지수' 판의 계산 (2026-11-28, GPT 시안 #24 을 실제 앱으로).
 *
 * 앱(src/components/market/MarketDesk.tsx)과 미리보기(template.html viewIndices)가 같은 파일을 쓴다 —
 * 미리보기는 build.mjs 의 inlineModule 로 그대로 끼워 넣으므로 import 를 쓰지 않는다.
 *
 * 얼음 · 불 — 쫄탐지수 구간(homeMood 의 band 와 같은 20점 단위)에 따라 카드 뒤에 얼음 결정이 자라거나 불 영상이 번진다.
 * 가운데(40~59)는 아무것도 그리지 않는다. 점수가 없으면 'neutral'. 그림일 뿐 매매 신호가 아니다.
 */

const fin = (x) => typeof x === 'number' && Number.isFinite(x);

/** 20점마다 한 구간 — 0~19 frost · 20~39 ice · 40~59 neutral · 60~79 ember · 80~100 flame */
export const DESK_CLIMATES = ['frost', 'ice', 'neutral', 'ember', 'flame'];

export function deskClimate(score) {
  if (!fin(score)) return 'neutral';
  return DESK_CLIMATES[Math.max(0, Math.min(4, Math.floor(score / 20)))];
}

/** 얼음 · 불이 번지는 정도 0~1 — 50 에서 멀수록 크다 (8 · 92 에서 다 찬다) */
export function deskExtent(score) {
  if (!fin(score)) return 0;
  return Math.min(1, Math.abs(score - 50) / 42);
}

/** 카드 뒤에 깔 것 — 얼음(frost · ice), 불(ember · flame), 없음(neutral) */
export function deskWeather(score) {
  const c = deskClimate(score);
  return c === 'frost' || c === 'ice' ? 'frost' : c === 'ember' || c === 'flame' ? 'fire' : null;
}

/**
 * 얼음 결정 — 가지가 부모 가지의 갈림점에 얼음이 닿은 뒤에야 자라기 시작한다.
 * 각 선의 --start · --rate 를 CSS 가 --spread(0→extent) 로 풀어 그린다. 같은 입력이면 같은 그림.
 */
export function deskFrostSvg() {
  const paths = [];
  function grow(x, y, angle, length, start, duration, depth) {
    const dx = Math.cos(angle) * length;
    const dy = Math.sin(angle) * length;
    paths.push(`<path d="M${x.toFixed(2)} ${y.toFixed(2)}l${dx.toFixed(2)} ${dy.toFixed(2)}" pathLength="1" style="--start:${start};--rate:${1 / duration};stroke-width:${0.5 + depth * 0.7}"/>`);
    if (depth === 0) return;
    for (const fraction of [0.34, 0.65, 0.86]) {
      for (const sign of [-1, 1]) {
        grow(x + dx * fraction, y + dy * fraction, angle + (sign * Math.PI) / 3, length * (0.56 - 0.3 * fraction), start + duration * fraction, duration * 0.38, depth - 1);
      }
    }
  }
  for (const [angle, length] of [[-166, 245], [-135, 174], [-99, 165], [-60, 175], [-25, 153]]) {
    grow(245, 155, (angle * Math.PI) / 180, length, 0, 0.67, 2);
  }
  return `<svg class="frost-field" viewBox="0 0 400 160" preserveAspectRatio="none" aria-hidden="true">${paths.join('')}</svg>`;
}

/** 쫄탐지수 흐름 그림의 크기 — 0~100 을 위아래 4 씩 띄워 108 높이에 그린다 */
export const DESK_CHART = { w: 600, h: 108 };

/**
 * 최근 1년 흐름 — 점수를 낸 시각(end)에서 365일 안의 값만. 없는 날(null)은 빼고 0 으로 채우지 않는다.
 * 돌려주는 것: { points: [{ t, v, x, y }], first, last } — 두 점이 안 되면 null.
 */
export function deskHistory(history, end) {
  const pts = (history ?? []).filter((p) => fin(p.v) && p.t <= end && p.t >= end - 365 * 86_400_000);
  if (pts.length < 2) return null;
  const first = pts[0].t;
  const last = pts[pts.length - 1].t;
  const span = last - first || 1;
  return {
    first,
    last,
    points: pts.map((p) => ({ t: p.t, v: p.v, x: Math.round(((p.t - first) / span) * DESK_CHART.w * 10) / 10, y: Math.round((DESK_CHART.h - 4 - p.v) * 10) / 10 })),
  };
}

/** 가장 가까운 점 — 그림 좌표 x 로 */
export function deskNearest(points, x) {
  let best = 0;
  for (let i = 1; i < points.length; i += 1) if (Math.abs(points[i].x - x) < Math.abs(points[best].x - x)) best = i;
  return best;
}

/** 시세판 거르기 · 줄 세우기 (2026-11-28 GPT 시안) */
export const DESK_BOARD_MARKETS = [['all', '전체'], ['kr', '국내'], ['us', '미국']];
export const DESK_BOARD_SORTS = [['default', '기본순'], ['up', '상승률순'], ['down', '하락률순']];

/**
 * 등락률로 줄 세우기 — 값이 없는 줄은 맨 아래(0 으로 보지 않는다). 기본순은 카탈로그 차례 그대로.
 * items: [{ id, ... }], changeOf: (id) => number | null
 */
export function deskSort(items, sort, changeOf) {
  const out = items.slice();
  if (sort !== 'up' && sort !== 'down') return out;
  return out.sort((a, b) => {
    const x = changeOf(a.id);
    const y = changeOf(b.id);
    if (!fin(x) || !fin(y)) return Number(fin(y)) - Number(fin(x));
    return sort === 'up' ? y - x : x - y;
  });
}

/** 화면의 고정 문구 — 앱 · 미리보기가 같은 글을 쓴다 */
export const DESK_TEXT = {
  title: '시장 지수',
  moodTitle: '미국 쫄탐지수',
  historyTitle: '쫄탐지수 흐름',
  historyRange: '최근 1년',
  boardTitle: '시장별 시세',
  factorsOpen: '지수 분석 보기',
  factorsClose: '접기',
  noHistory: '기간 내 점수 자료가 부족합니다.',
  noTrend: '장기 평균 자료 부족',
};

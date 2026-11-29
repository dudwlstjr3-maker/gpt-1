/**
 * 쫄탐일보 — 도메인 타입 정의
 *
 * 서버 어댑터 / API 응답 / 클라이언트 UI 가 공유하는 단일 계약(contract)이다.
 * 모든 수치 필드는 "값이 없음(null)"과 "값이 0"을 명확히 구분한다.
 */

/* ------------------------------------------------------------------ */
/* 공통                                                                 */
/* ------------------------------------------------------------------ */

/**
 * 시장 구분.
 *
 * 'kr' 은 타입에 남아 있지만 **심리 점수를 내는 시장이 아니다.**
 * 한국은 투자자별 순매수 · VKOSPI · 전종목 등락을 무료로 받을 길이 없어
 * 확보 가중치가 약 33% 에 그친다. 문턱(70%)을 한참 밑돌아 늘 "산출 불가" 로만
 * 뜨는 카드가 되므로, 시장 목록에서 뺐다.
 *
 * 대신 **되는 것은 그대로 둔다** — KOSPI · KOSDAQ 시세와 원/달러 환율은
 * 실제 값이 나오므로 지수 화면과 지표 화면에 남긴다.
 */
export type MarketId = 'us' | 'kr' | 'crypto';

/**
 * 심리 점수를 내고 시장 화면을 갖는 시장. 한국은 여기 없다.
 *
 * 크립토는 뺐다 (2026-11-26 사용자: "크립토는 그냥 빼버리자, 관심없다").
 * 쫄탐일보는 미국 · 한국 시장 신문이다. 'crypto' 라는 이름은 형(MarketId)에만 남아
 * 서버 내부 코드가 컴파일되게 할 뿐, 이 두 목록에 없으니 받지도 그리지도 않는다.
 */
export const MARKET_IDS: MarketId[] = ['us'];

/** 지수 화면이 훑는 묶음. 점수를 내지 않는 한국도 여기에는 들어간다. 크립토는 없다. */
export const INDEX_MARKET_IDS: MarketId[] = ['us', 'kr'];

export const MARKET_LABEL: Record<MarketId, string> = {
  us: '미국',
  kr: '한국',
  crypto: '크립토',
};

/** 데이터 제공 모드. DEMO 와 LIVE 는 절대 한 응답 안에서 섞이지 않는다. */
export type DataMode = 'LIVE' | 'DEMO';

/** 개별 섹션(카드 묶음)의 상태. UI 의 스켈레톤/빈값/오류 분기를 결정한다. */
export type SectionStatus = 'ok' | 'loading' | 'empty' | 'partial' | 'stale' | 'error';

/** 실시간성 표시. */
export type Freshness = 'live' | 'delayed' | 'stale' | 'demo';

export interface DataSource {
  /** 화면에 노출되는 출처명 */
  name: string;
  /** 출처 링크(없을 수 있음) */
  url?: string;
  /** 지연 시간(분). 0 이면 실시간. null 이면 알 수 없음 */
  delayMinutes: number | null;
  /** 이용약관/재배포 조건 메모 */
  terms?: string;
}

export interface Meta {
  /** 데이터 기준 시각 (ISO8601, UTC) */
  asOf: string;
  /** 서버가 이 값을 받아온 시각 */
  fetchedAt: string;
  freshness: Freshness;
  sources: DataSource[];
  /** 이 섹션에서 실패했거나 비어 있는 항목의 사유 */
  notes?: string[];
}

export interface Section<T> {
  status: SectionStatus;
  data: T | null;
  meta: Meta;
  /** status 가 error/partial 일 때 사용자에게 보여줄 메시지 */
  error?: string;
}

/* ------------------------------------------------------------------ */
/* 시장 세션                                                            */
/* ------------------------------------------------------------------ */

export type SessionPhase = 'pre' | 'regular' | 'post' | 'closed' | 'holiday' | 'always';

export const SESSION_LABEL: Record<SessionPhase, string> = {
  pre: '장전',
  regular: '장중',
  post: '장후',
  closed: '마감',
  holiday: '휴장',
  always: '24시간 거래',
};

export interface MarketSession {
  market: MarketId;
  phase: SessionPhase;
  /** 다음 상태 전환까지 남은 밀리초 (always 면 null) */
  msToNext: number | null;
  /** 다음 전환 라벨 (예: "장 시작까지") */
  nextLabel: string | null;
  /** 휴장 사유 */
  holidayName?: string;
}

/* ------------------------------------------------------------------ */
/* 가격                                                                 */
/* ------------------------------------------------------------------ */

export type QuoteKind = 'index' | 'equity' | 'crypto' | 'fx' | 'rate' | 'commodity' | 'volatility' | 'spread' | 'stat';

export type Unit = 'point' | 'currency' | 'percent' | 'bp' | 'ratio' | 'count' | 'usd_bn' | 'krw_bn';

export interface SeriesPoint {
  /** epoch ms (UTC) */
  t: number;
  v: number;
}

export interface Quote {
  id: string;
  /** 한국어 표시명 */
  name: string;
  /** 원문/티커 */
  symbol: string;
  market: MarketId;
  kind: QuoteKind;
  /** 현재가. null 이면 값 없음(0 아님) */
  price: number | null;
  /** 등락액 */
  change: number | null;
  /** 등락률(%) */
  changePct: number | null;
  /** 표시 통화 (KRW/USD/null=무통화) */
  currency: 'KRW' | 'USD' | null;
  unit: Unit;
  /** 소수점 자리수 */
  precision: number;
  /** 거래량 (없으면 null) */
  volume: number | null;
  volumeUnit?: Unit;
  /**
   * 시총 순위. 제공사가 주는 것만 채우고, 모르면 null 이다 — 지어내지 않는다.
   *
   * '오늘 불타는 것과 얼어붙은 것' 이 이 값을 본다. 순위가 300위 밖이면 후보에서
   * 뺀다 (src/lib/heatRank.mjs 의 CAP_RANK_MAX). 작은 종목은 하루 30% 씩도
   * 움직여서, 그것까지 후보에 넣으면 '오늘 유별났던 것' 이 늘 그 자리가 된다.
   */
  capRank?: number | null;
  /** 30포인트 내외의 미니 차트 */
  spark: SeriesPoint[];
  session: SessionPhase;
  meta: Meta;
  /** 값이 없을 때 사용자에게 보여줄 사유 */
  unavailableReason?: string;
}

export interface FlowSummary {
  /** 투자자별 당일 순매수 (단위: 억원) */
  foreign: number | null;
  institution: number | null;
  individual: number | null;
  unit: 'krw_100m';
  meta: Meta;
}

/* ------------------------------------------------------------------ */
/* Fear & Greed                                                        */
/* ------------------------------------------------------------------ */

export type FngStageId = 'extreme_fear' | 'fear' | 'neutral' | 'greed' | 'extreme_greed';

export interface FngStage {
  id: FngStageId;
  label: string;
  min: number;
  max: number;
}

export const FNG_STAGES: FngStage[] = [
  { id: 'extreme_fear', label: '극단적 공포', min: 0, max: 19 },
  { id: 'fear', label: '공포', min: 20, max: 39 },
  { id: 'neutral', label: '중립', min: 40, max: 59 },
  { id: 'greed', label: '탐욕', min: 60, max: 79 },
  { id: 'extreme_greed', label: '극단적 탐욕', min: 80, max: 100 },
];

export type Confidence = 'high' | 'medium' | 'low';

export const CONFIDENCE_LABEL: Record<Confidence, string> = {
  high: '높음',
  medium: '보통',
  low: '낮음',
};

/** 구성요소를 이루는 하위 지표 */
export interface SubMetricResult {
  id: string;
  label: string;
  /** 구성요소 내부 가중치 (합 100) */
  weight: number;
  /** 0~100 백분위 점수. null = 결측 */
  score: number | null;
  /** 원시값 */
  raw: number | null;
  rawLabel: string;
  /** 값이 클수록 공포인가? (true 면 점수 산출 시 반전) */
  inverted: boolean;
  /** 결측 사유 */
  missingReason?: string;
  /** 마지막 관측 시각 */
  asOf: string | null;
}

export interface ComponentResult {
  id: string;
  label: string;
  /** 시장 전체에서의 가중치(%) — 모든 구성요소 합 = 100 */
  weight: number;
  /** 결측 재조정 후 실제 적용된 가중치(%) */
  effectiveWeight: number;
  /** 0~100. null = 결측 */
  score: number | null;
  /** 전일 대비 구성요소 점수 변화 */
  deltaDay: number | null;
  /** 총점 변화에 대한 기여도(점) */
  contributionDay: number | null;
  description: string;
  sources: DataSource[];
  subMetrics: SubMetricResult[];
  available: boolean;
  missingReason?: string;
  asOf: string | null;
}

export interface FngHistoryPoint {
  /** epoch ms */
  t: number;
  /** null = 해당일 산출 불가 */
  v: number | null;
  formulaVersion: string;
}

export interface FngDriver {
  componentId: string;
  label: string;
  /** 점수 기여도(점). 양수=상승요인, 음수=하락요인 */
  contribution: number;
  detail: string;
}

export interface FngScore {
  market: MarketId;
  /** 0~100. null 이면 "산출 불가" */
  score: number | null;
  stage: FngStage | null;
  /** 산출 불가 사유 */
  unavailableReason?: string;

  deltaDay: number | null;
  deltaWeek: number | null;
  deltaMonth: number | null;

  /** 최근 30일 미니 차트 */
  spark: FngHistoryPoint[];

  /** 데이터 충족률 0~1 (최신 구성요소 가중치 합 / 100) */
  coverage: number;
  /** 신선도 점수 0~1 */
  freshnessScore: number;
  confidence: Confidence;
  confidenceReason: string;

  /** 산식 버전 */
  formulaVersion: string;
  /** 산출 시각 */
  computedAt: string;
  /** 사용된 역사적 분포 길이 */
  lookbackDays: number;

  components: ComponentResult[];
  topPositive: FngDriver | null;
  topNegative: FngDriver | null;

  /** 사이클 — 기간별 심리 위치와 현재 국면 */
  cycle: FngCycle;

  /**
   * 쫄탐지수와 함께 보는 두 가지의 지금 상태 (2026-11-26, 미국만).
   * 추세(대표 지수가 252거래일 평균선 위인가)와 VIX(35 이상인가). 사실 표시이지 매매 신호가 아니다.
   * 받지 못하면 없다 — 0 이나 '위' 로 채우지 않는다.
   */
  overlayNow?: FngOverlayNow | null;

  meta: Meta;
}

/** 시간 구간 (epoch ms, 양 끝 포함) */
export interface TimeSpan {
  from: number;
  to: number;
}

/** 홈 카드에 붙는 두 칩의 지금 값 */
export interface FngOverlayNow {
  trend: {
    /** 대표 지수 이름 (S&P 500) */
    name: string;
    maDays: number;
    /** 평균선 위면 true, 아래면 false, 날이 모자라면 null */
    above: boolean | null;
    /** 평균선에서 떨어진 정도 (%) */
    gapPct: number | null;
  } | null;
  vix: {
    threshold: number;
    value: number | null;
    high: boolean | null;
  } | null;
}

/** 심리 상세 차트에 겹치는 구간들 */
export interface FngOverlays {
  /** 대표 지수가 평균선 아래였던 구간 */
  trend: { name: string; maDays: number; spans: TimeSpan[] } | null;
  /** VIX 가 기준 이상이던 구간 */
  vix: { threshold: number; spans: TimeSpan[] } | null;
}

/* ------------------------------------------------------------------ */
/* 심리 사이클                                                          */
/* ------------------------------------------------------------------ */

/**
 * 국면은 "지금 점수가 어느 구간인가(수준)"와 "올라가는 중인가 내려가는 중인가(방향)"를
 * 조합한 서술이다. 앞으로의 방향을 예측하지 않는다.
 */
export type CyclePhaseId =
  | 'recovery'   // 공포 + 상승 → 회복 시도
  | 'deepening'  // 공포 + 하락 → 공포 심화
  | 'improving'  // 중립 + 상승 → 개선
  | 'weakening'  // 중립 + 하락 → 약화
  | 'heating'    // 탐욕 + 상승 → 과열 진행
  | 'cooling'    // 탐욕 + 하락 → 탐욕 후퇴
  | 'unknown';

export interface CyclePhase {
  id: CyclePhaseId;
  label: string;
  /** 수준 축 */
  levelLabel: string;
  /** 방향 축 */
  directionLabel: string;
  /** 한 줄 서술 (사실 기반) */
  description: string;
}

export const CYCLE_PHASE_LABEL: Record<CyclePhaseId, string> = {
  recovery: '회복 시도',
  deepening: '공포 심화',
  improving: '개선',
  weakening: '약화',
  heating: '과열 진행',
  cooling: '탐욕 후퇴',
  unknown: '판단 불가',
};

export interface FngCycleHorizon {
  id: 'short' | 'mid' | 'long';
  label: string;
  windowDays: number;
  /** 이 기간 안에서 현재 점수가 놓인 백분위 (0~100). null = 표본 부족 */
  percentile: number | null;
  mean: number | null;
  min: number | null;
  max: number | null;
  /** 기간 시작 대비 점수 변화 */
  change: number | null;
  direction: 'up' | 'down' | 'flat' | 'unknown';
  /** 이 기간 평균이 속한 단계 */
  averageStage: FngStage | null;
  /** 미니 차트용 (다운샘플) */
  points: FngHistoryPoint[];
  /** 표본이 부족할 때 사유 */
  unavailableReason?: string;
}

export interface FngCycle {
  market: MarketId;
  score: number | null;
  /** 20일 이동평균 */
  ma20: number | null;
  /** 최근 10일 기울기 (점/일) */
  slope: number | null;
  phase: CyclePhase;
  horizons: FngCycleHorizon[];
}

/* ------------------------------------------------------------------ */
/* 구간별 과거 통계                                                       */
/* ------------------------------------------------------------------ */

/**
 * "이 점수 구간이던 날들 이후 대표 지수가 어떻게 움직였는가"를 집계한 서술 통계.
 * 매매 신호가 아니며 미래 수익을 예측하지 않는다.
 */
export interface FngBandStat {
  stageId: FngStageId;
  stageLabel: string;
  /** 표본 일수 */
  sampleDays: number;
  /** 이후 N거래일 수익률 평균(%) */
  avgForward: number | null;
  /** 중앙값(%) */
  medianForward: number | null;
  /** 사분위수 — 화면의 상자그림이 쓴다 */
  p25: number | null;
  p75: number | null;
  /** 플러스로 끝난 비율(%) */
  positiveShare: number | null;
  /** 최악/최선 */
  worst: number | null;
  best: number | null;
}

export interface FngBandStats {
  /** 앞으로 몇 거래일을 봤는가 */
  forwardDays: number;
  /** 비교 대상 지수 이름 */
  benchmarkName: string;
  /** 전체 표본 일수 */
  totalDays: number;
  bands: FngBandStat[];
  /** 데이터 성격에 대한 경고 (DEMO 여부 등) */
  caveat: string;
}

/* ------------------------------------------------------------------ */
/* 과거 사건 표식                                                        */
/* ------------------------------------------------------------------ */

export type MarketEventCategory = 'crisis' | 'shock' | 'policy';

export const MARKET_EVENT_CATEGORY_LABEL: Record<MarketEventCategory, string> = {
  crisis: '위기',
  shock: '급락',
  policy: '정책',
};

/** 실제로 있었던 사건. 날짜와 이름은 사실이며 이 앱이 만들어 낸 값이 아니다. */
export interface MarketEvent {
  id: string;
  /** 사건 기준일 (YYYY-MM-DD) */
  date: string;
  label: string;
  /** 무슨 일이었는지 한 줄 */
  note: string;
  category: MarketEventCategory;
  /** 이 사건을 표시할 시장 */
  markets: MarketId[];
}

/** 사건 + 그 시점에 이 앱이 산출한 점수 */
export interface EventMarker {
  id: string;
  date: string;
  label: string;
  note: string;
  category: MarketEventCategory;
  /** 히스토리에서 실제로 매칭된 시점 (epoch ms) */
  t: number;
  /** 매칭된 시점이 사건일에서 며칠 떨어져 있는가 */
  offsetDays: number;
  score: number | null;
  stageId: FngStageId | null;
  stageLabel: string | null;
  /** 점수를 붙이지 못한 사유 */
  unavailableReason?: string;
  /**
   * DEMO 합성 데이터에서 뽑은 값인가.
   * true 면 "그날 실제로 이 값이었다"가 아니라 "합성 세계에서 계산된 값"이다.
   */
  synthetic: boolean;
}

export interface FngEvents {
  markers: EventMarker[];
  /** 사건 목록의 범위를 벗어나 표시하지 못한 개수 */
  outOfRange: number;
  /** 화면에 그대로 노출할 한계 문구 */
  caveat: string;
}

export interface FngDetail extends FngScore {
  /** 1M/3M/1Y/3Y/10Y 를 모두 담는 최대 길이 히스토리 */
  history: FngHistoryPoint[];
  /** 과거 위기 시점 표식 */
  events: FngEvents;
  /** 구간별 과거 통계 (표본이 부족하면 null) */
  bandStats: FngBandStats | null;
  /** 추세 · VIX 35 구간 — 차트에 겹쳐 본다 (2026-11-26) */
  overlays: FngOverlays | null;
  /** 대표 시장 가격 (점수와 겹쳐 보기용) */
  benchmark: {
    id: string;
    name: string;
    series: SeriesPoint[];
    precision: number;
  } | null;
  methodology: {
    version: string;
    summary: string;
    steps: string[];
    winsorization: string;
    coverageRule: string;
    scaleWarning: string;
    /** 다른 공포·탐욕 지수를 훑어보고 무엇을 넣고 뺐는지 */
    compositionNote: string;
  };
}

/* ------------------------------------------------------------------ */
/* 거시 지표 / 캘린더 / 뉴스                                             */
/* ------------------------------------------------------------------ */

export type MacroTrend = 'up' | 'down' | 'flat' | 'unknown';

export interface MacroIndicator {
  id: string;
  name: string;
  /** 소속: 미국 / 한국 / 글로벌 / 크립토 */
  group: '미국' | '한국' | '글로벌' | '크립토';
  value: number | null;
  previous: number | null;
  unit: Unit;
  precision: number;
  /** 표시용 접미사 (예: "%", "bp") */
  suffix?: string;
  trend: MacroTrend;
  /** 위험 신호 여부 — 색상이 아닌 텍스트로도 표기 */
  riskLevel: 'normal' | 'watch' | 'alert' | 'unknown';
  riskNote: string;
  /** 홈 화면 요약에 노출할지 */
  featured: boolean;
  releaseDate: string | null;
  nextRelease: string | null;
  /** 추이 미니 차트 (시계열이 있는 지표만) */
  spark?: SeriesPoint[];
  meta: Meta;
}

/* ------------------------------------------------------------------ */
/* 생활 속 경제 이야기                                                    */
/*                                                                     */
/* 시세와 달리 1년에 한두 번 바뀌는, "우리 형편이 어느 정도인가"를 재는     */
/* 숫자들이다. 매매 판단용이 아니라 뉴스에 나오는 말을 알아듣기 위한        */
/* 배경 지식으로 따로 둔다.                                              */
/* ------------------------------------------------------------------ */

/** 나란히 놓고 비교하는 값 하나 (예: 한국 / 미국 / OECD 평균) */
export interface BasicComparison {
  label: string;
  value: number | null;
  precision: number;
  suffix: string;
  /** 비교의 중심이 되는 항목 — 화면에서 강조한다 */
  primary?: boolean;
}

export interface EconomyBasic {
  id: string;
  /**
   * 이 지표의 이름 (예: '1인당 GDP · GDP per capita').
   *
   * 카드에서 제목 자리에 크게 선다. 한동안 여기에 이름이 아니라 이름을 풀어 쓴
   * 말('국민 한 사람 몫의 생산')이 들어 있었는데, 제목 자리에 설명이 서면
   * 그게 무엇의 이름인지 알 수 없다 — 다른 자료에서 본 말과 이어 볼 수도 없다.
   */
  name: string;
  /**
   * 그 이름을 풀어 쓴 쉬운 말 (예: '국민 한 사람 몫의 생산').
   *
   * 이름 아래 작게 붙는다. 이름만으로는 무슨 숫자인지 모르는 사람을 위한 것이지,
   * 이름을 대신하는 것이 아니다.
   */
  plainName: string;
  /** 대표 숫자. 값이 없으면 null — 0 으로 채우지 않는다 */
  value: number | null;
  /** 직전 발표치 */
  previous: number | null;
  precision: number;
  suffix: string;
  /** 대표 숫자를 한 문장으로 읽어 준 것 */
  reading: string;
  /** 나란히 놓고 보는 값들 — 원칙적으로 한국·중국·일본·미국 네 나라 */
  comparisons: BasicComparison[];
  /**
   * 나라끼리 그대로 견주면 안 되는 지표에 그 이유를 적는다.
   * (기준연도가 다르거나, 애초에 한 나라에만 있는 개념이거나)
   */
  comparisonNote?: string;
  /**
   * 비교값들이 같은 잣대로 잰 숫자인가. 생략하면 true.
   *
   * false 면 화면이 막대를 그리지 않는다. 기준연도가 제각각인 소비자심리지수 같은
   * 값에 길이를 그려 주면, 글로 "견주지 말라"고 적어 둬도 눈이 먼저 비교해 버린다.
   */
  sameScale?: boolean;
  /**
   * 지나온 값. 연 1~2회 발표되는 지표라 점이 성기고, 그래서 더 유용하다 —
   * 숫자 하나만 보면 그게 높은 건지 낮은 건지 알 수가 없다.
   * 받지 못하면 비운다. 화면은 있을 때만 선을 그린다.
   */
  history?: SeriesPoint[];
  /** 나라별 지나온 값 (비교선용). 없으면 한국 선만 그린다. */
  historyByCountry?: { label: string; points: SeriesPoint[] }[];
  /** 기준 시점 표기 (예: "2025년", "2025년 7월") */
  asOfLabel: string;
  /** 통계기관이 공식 발표하는 지표인지 */
  official: boolean;
  /** 공식 지표가 아닐 때 그 사실을 알리는 한 줄 */
  officialNote?: string;
  meta: Meta;
}

/* ------------------------------------------------------------------ */
/* 예측시장 (폴리마켓 등)                                                 */
/*                                                                     */
/* 사람들이 어떤 사건에 얼마를 걸고 있는지를 보여주는 화제성 정보다.        */
/* 시세가 아니고 확률도 아니다 — 값은 '가격'이고, 그 사실을 화면에 적는다.  */
/* 계속 바뀌므로 다른 섹션보다 짧은 주기로 갱신한다.                        */
/* ------------------------------------------------------------------ */

export interface PredictionOutcome {
  /** 선택지 이름 (원문. 예: Yes / No) */
  label: string;
  /** 한국어 표기. 원문을 그대로 쓸 때는 null */
  labelKo: string | null;
  /** 0~100 으로 환산한 가격. 확률이 아니다. 값이 없으면 null */
  price: number | null;
}

export interface PredictionMarket {
  id: string;
  /** 원문 질문 (영어일 수 있다) */
  question: string;
  /** 한국어로 옮긴 질문. 옮기지 못했으면 null 이고 화면은 원문을 보여준다 */
  questionKo: string | null;
  /** 한국어 질문의 출처 — 제공사가 준 것인지 이 앱이 옮긴 것인지 */
  questionOrigin: 'provider' | 'derived' | null;
  /** 값이 가장 높은 선택지부터. 최대 4개까지만 화면에 쓴다 */
  outcomes: PredictionOutcome[];
  /** 24시간 전 대비 최상위 선택지 가격 변화(%p) */
  changeDay: number | null;
  /** 24시간 거래대금 (USD) */
  volume24h: number | null;
  /** 마감 예정 시각 (ISO). 알 수 없으면 null */
  closesAt: string | null;
  /** 원문 링크. DEMO 처럼 실제 링크가 없으면 빈 문자열 */
  url: string;
  /** 값을 받지 못했을 때의 사유 */
  unavailableReason?: string;
}

export interface PredictionDigest {
  /** 어느 서비스에서 왔는지 — 화면에 그대로 노출한다 */
  venue: string;
  markets: PredictionMarket[];
  meta: Meta;
}

/* ------------------------------------------------------------------ */
/* 시장 위험 신호등                                                         */
/* ------------------------------------------------------------------ */

/** 위험 단계. 색상뿐 아니라 라벨·기호로도 표기한다. */
export type RiskLevel = 'calm' | 'normal' | 'watch' | 'alert';

export const RISK_LEVEL_LABEL: Record<RiskLevel, string> = {
  calm: '안정',
  normal: '보통',
  watch: '관찰',
  alert: '주의',
};

export const RISK_LEVEL_GLYPH: Record<RiskLevel, string> = {
  calm: '○',
  normal: '●',
  watch: '△',
  alert: '▲',
};

export interface RiskBand {
  level: RiskLevel;
  /** 구간 시작(포함). null = 하한 없음 */
  from: number | null;
  /** 구간 끝(미포함). null = 상한 없음 */
  to: number | null;
  label: string;
}

export interface RiskIndicator {
  id: string;
  /** 한국어 표시명 */
  name: string;
  /** 짧은 이름 (타일용) */
  shortName: string;
  /**
   * 작게 붙는 원래 이름 (업계 용어 · 영어).
   * 큰 글씨는 쉬운 우리말로 두고, 원래 이름은 지우지 않고 작게 남긴다 —
   * 지우면 기사나 다른 자료에서 같은 값을 봤을 때 같은 것인지 알 수 없다.
   */
  term?: string;
  /** 어느 시장의 위험을 보는 지표인가 */
  scope: MarketId | 'global';
  value: number | null;
  previous: number | null;
  change: number | null;
  changePct: number | null;
  unit: Unit;
  precision: number;
  suffix: string;
  /** 값이 클수록 위험한가, 작을수록 위험한가 */
  direction: 'higher_is_riskier' | 'lower_is_riskier';
  level: RiskLevel;
  /** 밴드 스케일에서 현재 값의 위치 (0~100). null = 값 없음 */
  position: number | null;
  bands: RiskBand[];
  /** 스케일 표시 범위. 위험의 한계가 아니라 막대를 그리는 범위일 뿐이다 */
  scaleMin: number;
  scaleMax: number;
  /**
   * 값이 막대 범위를 벗어났는가.
   * 벗어난 값을 조용히 가장자리에 붙여 두면 "더 갈 데가 없다"로 잘못 읽힌다.
   */
  offScale: 'below' | 'above' | null;
  /** 이 막대가 어디까지만 그려지는지, 과거엔 얼마나 더 갔는지 */
  scaleNote: string;
  /** 이 지표가 왜 중요한가 (고정 설명) */
  why: string;
  /** 값이 오르면 무슨 일이 벌어지는가 (초보자용 고정 설명) */
  whenUp: string;
  /** 값이 내리면 무슨 일이 벌어지는가 */
  whenDown: string;
  /** 지금 수치를 어떻게 읽어야 하는가 (값에 따라 달라지는 해석) */
  reading: string;
  spark: SeriesPoint[];
  /** 값이 없을 때 사유 */
  unavailableReason?: string;
  meta: Meta;
}

export interface RiskDigest {
  indicators: RiskIndicator[];
  /** 주의 단계 개수 */
  alertCount: number;
  /** 관찰 이상 개수 */
  watchCount: number;
  /** 값을 산출한 지표 수 */
  availableCount: number;
  /** 한 줄 종합 (사실 기반) */
  headline: string;
  generatedAt: string;
}

export type EventImportance = 'high' | 'medium' | 'low';

export type EventCategory =
  | 'central_bank'
  | 'inflation'
  | 'employment'
  | 'pmi'
  | 'gdp'
  | 'expiry'
  | 'earnings'
  | 'crypto';

export const EVENT_CATEGORY_LABEL: Record<EventCategory, string> = {
  central_bank: '통화정책',
  inflation: '물가',
  employment: '고용',
  pmi: 'PMI',
  gdp: 'GDP',
  expiry: '옵션만기',
  earnings: '실적',
  crypto: '크립토',
};

export interface CalendarEvent {
  id: string;
  title: string;
  country: 'US' | 'KR' | 'GLOBAL';
  /**
   * 이 일정이 어느 시장을 움직이는가.
   * country 와 다를 수 있다 — 크립토 일정은 특정 국가에 묶이지 않는다.
   * 화면의 미국·한국·크립토 구분은 country 가 아니라 이 값을 따른다.
   */
  market: MarketId | 'global';
  category: EventCategory;
  importance: EventImportance;
  /** KST 기준 시각 (ISO8601 with +09:00) */
  scheduledAt: string;
  /** 시각 미정 여부 */
  timeTbd: boolean;
  forecast: string | null;
  previous: string | null;
  actual: string | null;
  unit: string | null;
  note?: string;
  source: DataSource;
}

export interface NewsItem {
  id: string;
  /** 한국어 요약 (1~2문장) */
  summaryKo: string;
  /** 원문 제목 */
  titleOriginal: string;
  outlet: string;
  publishedAt: string;
  url: string;
  markets: MarketId[];
  /** 요약이 기계 번역/요약인지 명시 */
  summaryOrigin: 'provider' | 'derived';
}

/* ------------------------------------------------------------------ */
/* 오늘의 시장 요약                                                      */
/* ------------------------------------------------------------------ */

export interface SummaryLine {
  /** fact = 관측된 수치, interpretation = 해석 */
  kind: 'fact' | 'interpretation' | 'insufficient';
  text: string;
  /** 근거가 된 데이터 id 목록 */
  evidence: string[];
}

export interface MarketSummary {
  lines: SummaryLine[];
  generatedAt: string;
  /** 근거 부족 여부 */
  insufficient: boolean;
}

/* ------------------------------------------------------------------ */
/* 스냅샷 (API 최상위 응답)                                               */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* 선물 시장                                                            */
/* ------------------------------------------------------------------ */

/** 인도월 곡선의 한 점 (1 = 근월물) */
export interface FuturesCurvePoint {
  n: number;
  value: number;
  /** 이 값의 거래일 (곡선의 모든 점은 같은 날이다) */
  at: string;
}

export interface FuturesQuote {
  /** futuresCatalog 의 id */
  id: string;
  last: number | null;
  /** 고른 기간 동안의 변화폭 */
  change: number | null;
  /** 고른 기간 동안의 변화율 (%) */
  changePct: number | null;
  spark: SeriesPoint[];
  /**
   * 선물 계약이 아니라 현물·지표를 대신 쓴 경우 무엇을 썼는지.
   * 화면에 그대로 나간다 — 안 적으면 선물 가격으로 읽힌다.
   */
  proxyNote?: string;
  /**
   * 인도월 1~4 가격. 콘탱고·백워데이션을 읽는 재료다.
   * 받은 항목에만 있다 — 대부분의 선물은 거래소 유료 시세라 곡선을 받을 수 없다.
   */
  curve?: FuturesCurvePoint[];
  /** 값이 없을 때 사유 (거래소 유료 데이터 등) */
  unavailableReason?: string;
  meta: Meta;
}

export interface FuturesBoard {
  /** 어느 기간의 등락률인가 */
  range: string;
  rows: FuturesQuote[];
  /** 값을 채운 항목 수 / 전체 */
  availableCount: number;
  totalCount: number;
  generatedAt: string;
}

export interface SnapshotSections {
  sessions: Section<MarketSession[]>;
  fng: Section<FngScore[]>;
  quotes: Section<Record<MarketId, Quote[]>>;
  flows: Section<FlowSummary>;
  macro: Section<MacroIndicator[]>;
  basics: Section<EconomyBasic[]>;
  prediction: Section<PredictionDigest>;
  risk: Section<RiskDigest>;
  regime: Section<RegimeDigest>;
  calendar: Section<CalendarEvent[]>;
  news: Section<NewsItem[]>;
  futures: Section<FuturesBoard>;
  summary: Section<MarketSummary>;
}

export type SectionKey = keyof SnapshotSections;

export interface Snapshot {
  mode: DataMode;
  /** DEMO 시나리오 이름 (LIVE 면 null) */
  scenario: DemoScenario | null;
  /** 서버가 스냅샷을 조립한 시각 */
  generatedAt: string;
  /** 마지막 전체 업데이트 시각 = 섹션 중 가장 오래된 fetchedAt */
  lastFullUpdate: string;
  /** USD/KRW — 통화 전환에 사용 */
  usdKrw: number | null;
  formulaVersion: string;
  sections: SnapshotSections;
  /** 스냅샷 전체가 실패한 경우 */
  fatalError?: string;
}

export type DemoScenario = 'normal' | 'loading' | 'empty' | 'partial' | 'stale' | 'error';

export const DEMO_SCENARIOS: { id: DemoScenario; label: string; description: string }[] = [
  { id: 'normal', label: '정상', description: '모든 섹션이 정상 응답합니다.' },
  { id: 'loading', label: '로딩', description: '응답이 지연되어 스켈레톤이 표시됩니다.' },
  { id: 'empty', label: '빈값', description: '데이터가 비어 있는 상태입니다.' },
  { id: 'partial', label: '부분 실패', description: '일부 구성요소가 결측되어 재조정/산출 불가가 발생합니다.' },
  { id: 'stale', label: '오래된 데이터', description: '기준 시각이 오래되어 stale 배지가 표시됩니다.' },
  { id: 'error', label: '전체 오류', description: '스냅샷 조립이 실패한 상태입니다.' },
];

/* ------------------------------------------------------------------ */
/* 자산 상세                                                            */
/* ------------------------------------------------------------------ */

export type RangeKey = '1D' | '1W' | '1M' | '3M' | '1Y' | '3Y';

/**
 * 종목 상세 화면이 실제로 내주는 구간.
 *
 * 화면과 API 가 따로 들고 있다가 어긋나 있었다 — 화면은 다섯 칸인데 API 는
 * 여섯 구간을 받아 와서, 3년치는 매번 제공사를 한 번 더 부르고 그대로 버렸다.
 * 무료 API 는 호출 한도가 빠듯해서 그냥 낭비가 아니라 실제로 손해다.
 * 이제 한 곳에서 정하고 양쪽이 같이 읽는다.
 *
 * 3년을 뺀 이유는 두 가지다. 320px 에서 여섯 칸이면 글자가 붙고,
 * CoinGecko 무료 티어가 애초에 365일까지만 준다.
 */
export const ASSET_RANGES: RangeKey[] = ['1D', '1W', '1M', '3M', '1Y'];

/* ------------------------------------------------------------------ */
/* 재무제표 (SEC 공시)                                                   */
/* ------------------------------------------------------------------ */

/** 재무 항목 한 기간의 값 */
export interface FinancialPoint {
  /** 기간 끝 (YYYY-MM-DD) */
  end: string;
  /** 기간 시작. 재무상태표 항목은 시점 값이라 없다. */
  start?: string;
  value: number;
  /** 어느 보고서에서 왔는가 (10-K · 10-Q) */
  form: string;
  /** 그 보고서가 접수된 날 */
  filed: string;
  fy: number | null;
  fp: string;
}

export interface FinancialLine {
  id: string;
  /** 큰 글씨 — 쉬운 우리말 */
  label: string;
  /** 작은 글씨 — 원래 이름 (한국어 용어 · 영어). 지우면 다른 자료와 대조할 길이 없어진다. */
  term: string;
  hint: string;
  unit: 'usd' | 'usd_per_share';
  /**
   * 기간 값(손익·현금흐름)인가 시점 값(재무상태표)인가.
   *
   * 시점 값은 '3분기 부채' 같은 게 없다 — 그 날짜의 잔액이 있을 뿐이다.
   * 화면이 분기/연간 토글을 이 줄에 적용하면 안 되므로 성질을 함께 보낸다.
   */
  kind: 'duration' | 'instant';
  /**
   * 실제로 쓴 XBRL 태그. 회사마다 다른 태그를 쓰기 때문에 밝힌다 —
   * 회사끼리 견줄 때 같은 것을 보고 있는지가 중요하다.
   */
  tag: string | null;
  quarterly: FinancialPoint[];
  annual: FinancialPoint[];
  /** 값이 없으면 왜 없는지 */
  unavailableReason?: string;
}

export interface Fundamentals {
  cik: string;
  ticker: string;
  /** SEC 가 돌려준 회사 이름 (원문) */
  entityName: string | null;
  lines: FinancialLine[];
  /** 주가를 이익으로 나눈 값. 어떻게 냈는지를 함께 담는다. */
  valuation: {
    basis: 'ttm' | 'annual' | null;
    eps: number | null;
    per: number | null;
    period: string | null;
    note: string;
  };
  /**
   * 4분기가 분기 표에서 빌 수 있다는 사실.
   * 10-K 는 한 해 전체를 담고 4분기를 따로 담지 않는 경우가 있는데,
   * 연간에서 1~3분기를 빼서 채우지 않는다 — 그건 회사가 보고한 값이 아니다.
   */
  quarterlyGapNote: string;
  meta: Meta;
}

export interface AssetDetail {
  quote: Quote;
  /** ASSET_RANGES 에 있는 구간만 채워진다 */
  ranges: Partial<Record<RangeKey, SeriesPoint[]>>;
  /**
   * 비어 있는 구간이 왜 비었는지.
   *
   * 무료 제공사는 종목마다 주는 기간이 다르다 — 코인은 365일까지, Stooq 는
   * 일봉만, 한국 개별주는 아예 없다. 빈 상자만 보여주면 사람은 고장인 줄 알고
   * 새로고침을 누르므로, 그 자리에 이유를 대신 찍는다.
   */
  unavailable?: Partial<Record<RangeKey, string>>;
  /** 같은 시장의 F&G 점수(겹쳐보기용) */
  fngOverlay: Partial<Record<RangeKey, FngHistoryPoint[]>>;
  /**
   * 재무제표. 미국 상장사만 있다 — SEC 공시가 있는 회사에 한한다.
   * 지수·원자재·환율·코인에는 없다.
   */
  fundamentals?: Fundamentals;
  /** 재무제표가 없는 경우 왜 없는지 */
  fundamentalsUnavailable?: string;
  mode: DataMode;
}

/* ------------------------------------------------------------------ */
/* 알림                                                                 */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* 내 기준 — 사용자가 정한 조건                                          */
/*                                                                     */
/* 매매 신호가 아니다. 조건도 문턱도 사용자가 정하고, 앱은 "지금 그 값이  */
/* 얼마인가" 만 답한다. 그래서 결과에 등급이 없고 개수만 있다.            */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* 국면 전광판                                                          */
/* ------------------------------------------------------------------ */

export type RegimeAxisId = 'vol' | 'credit' | 'drawdown' | 'trend';

export type RegimeBandId =
  | 'extreme_fear'
  | 'fear'
  | 'caution'
  | 'middle'
  | 'calm'
  | 'hot'
  | 'extreme_hot';

export interface RegimeAxisDef {
  id: RegimeAxisId;
  label: string;
  /** 좁은 자리(막대 옆 이름표)용 짧은 이름 */
  short: string;
  weight: number;
  invert: boolean;
  unit: string;
  precision: number;
  hint: string;
}

export interface RegimeAxisResult extends RegimeAxisDef {
  /** 0~100. 높을수록 과열 쪽. 산출 못 하면 null */
  percentile: number | null;
  value: number | null;
  /** 분포를 만드는 데 쓴 햇수 */
  years: number;
  asOf?: number;
  /** percentile 이 null 인 이유 */
  reason?: string;
}

export interface RegimeBand {
  id: RegimeBandId;
  max: number;
  label: string;
  glyph: string;
  tone: 'danger' | 'warn' | 'neutral' | 'ok';
}

export interface RegimeRarity {
  /** 아래쪽 극단인지 위쪽 극단인지. 가운데면 null */
  side: 'low' | 'high' | null;
  band: RegimeBand | null;
  recordYears?: number;
  /** 이보다 극단이었던 마지막 시점. 그런 날이 없으면 null */
  sinceT?: number | null;
  months?: number | null;
  text: string | null;
  headline?: string;
  /** 1년 이상 만이거나 기록상 최초일 때만 true. 화면·알림은 이때만 크게 쓴다 */
  notable: boolean;
}

export interface RegimeBoard {
  asOf: number | null;
  /** 0~100. 낮을수록 공포. 못 내면 null */
  score: number | null;
  coverage: number;
  axes: RegimeAxisResult[];
  band: RegimeBand | null;
  unavailableReason?: string;
  rarity: RegimeRarity | null;
  lookbackYears: number;
}

/** 전광판 섹션이 실어 나르는 것 — 지금 값 + 20년 곡선 */
export interface RegimeDigest {
  board: RegimeBoard;
  /** 20년 점수 곡선 (주 단위로 솎아냄) */
  history: { t: number; score: number }[];
  /** 축별 원자료 출처 */
  sources: DataSource[];
  generatedAt: string;
}

export type CriterionComparator = 'gte' | 'lte';

export type Criterion =
  /** 시장의 심리 점수 */
  | { id: string; kind: 'fng'; market: MarketId; comparator: CriterionComparator; value: number }
  /** 위험 신호등에서 특정 단계인 지표의 개수 */
  | { id: string; kind: 'risk_count'; level: RiskLevel; comparator: CriterionComparator; value: number }
  /** 특정 위험 지표의 값 */
  | { id: string; kind: 'risk_value'; indicatorId: string; comparator: CriterionComparator; value: number }
  /** 국면 점수 (지난 20년 분포 기준) */
  | { id: string; kind: 'regime'; comparator: CriterionComparator; value: number };

export type AlertRuleType =
  | 'fng_stage_change'
  | 'fng_threshold'
  | 'regime_rarity'
  | 'price_target'
  | 'price_move'
  | 'risk_spike'
  | 'calendar_reminder';

export interface AlertRule {
  id: string;
  type: AlertRuleType;
  enabled: boolean;
  label: string;
  /** 대상 (시장 id 또는 quote id) */
  target: string;
  /** 임계값 */
  threshold?: number;
  direction?: 'above' | 'below' | 'both';
  /** 쿨다운(분) */
  cooldownMinutes: number;
  createdAt: number;
}

export interface AlertEvent {
  id: string;
  ruleId: string;
  title: string;
  body: string;
  firedAt: number;
  /** 중복 방지 키 */
  dedupeKey: string;
  read: boolean;
}

/* ------------------------------------------------------------------ */
/* 쫄탐광장 — 내일 맞히기 · 한 줄 토론 (2026-11-26)                        */
/* ------------------------------------------------------------------ */

export type PlazaPick = 'up' | 'down';
export type PlazaMarketId = 'spx' | 'kospi';
/** up/down = 직전 거래일 종가 대비, flat = 보합(점수 변동 없음), void = 자료가 끝내 없어 무효 */
export type PlazaResult = 'up' | 'down' | 'flat' | 'void';

/** 지금 받는 판 — 사람들 몫은 내가 고른 뒤에만 보인다(따라 고르기를 줄이려고) */
export interface PlazaRoundOpen {
  date: string;
  /** 마감 = 장 시작 (ISO) */
  cutoff: string;
  n: number;
  ups: number | null;
  downs: number | null;
  myPick: PlazaPick | null;
}

/** 마감됐고 결과를 기다리는 판 */
export interface PlazaRoundRunning {
  date: string;
  /** 채점 가능 시각 = 장 마감 30분 뒤 (ISO) */
  resolveAt: string;
  n: number;
  ups: number;
  downs: number;
  myPick: PlazaPick | null;
}

export interface PlazaRoundDone {
  date: string;
  result: PlazaResult;
  /** 직전 거래일 종가 대비 % (무효면 null) */
  changePct: number | null;
  n: number;
  ups: number;
  downs: number;
  myPick: PlazaPick | null;
  myDelta: number | null;
}

export interface PlazaMarketRounds {
  market: PlazaMarketId;
  name: string;
  region: string;
  open: PlazaRoundOpen;
  running: PlazaRoundRunning | null;
  recent: PlazaRoundDone[];
}

export interface PlazaLeader {
  rank: number;
  /** 가운데를 가린 이름 (김*수) */
  name: string;
  /** 카카오 실명(이름) 항목으로 받은 이름이면 true, 카카오 닉네임이면 false */
  real: boolean;
  rating: number;
  played: number;
  correct: number;
  me: boolean;
  /** DEMO 예시 회원 */
  example: boolean;
}

export interface PlazaPost {
  id: string;
  name: string;
  real: boolean;
  /** 글쓴이 레이팅 (순위표 기준 판 수 미만이면 null) */
  rating: number | null;
  /** 가려진 글은 null (내 글이면 보인다) */
  text: string | null;
  t: string;
  likes: number;
  liked: boolean;
  reported: boolean;
  hidden: boolean;
  mine: boolean;
  example: boolean;
}

export interface PlazaHistoryItem {
  market: PlazaMarketId;
  date: string;
  pick: PlazaPick;
  result: PlazaResult;
  delta: number;
}

export interface PlazaMe {
  name: string;
  real: boolean;
  rating: number;
  played: number;
  correct: number;
  streak: number;
  best: number;
  rank: number | null;
  history: PlazaHistoryItem[];
}

export interface PlazaState {
  mode: DataMode;
  /** memory = 서버가 다시 뜨면 사라짐, redis = 오래 남음 */
  storage: 'memory' | 'redis';
  asOf: string;
  me: PlazaMe | null;
  markets: PlazaMarketRounds[];
  leaderboard: PlazaLeader[];
  /** 순위표에 오른 사람 수 */
  ranked: number;
  posts: PlazaPost[];
  /** 카카오 로그인이 설정됐는가 · DEMO 연습 로그인이 열려 있는가 */
  auth: { kakao: boolean; demo: boolean };
  rules: { postMax: number; minPlayed: number; hideAfter: number; ratingStart: number; k: number };
}

/* ------------------------------ 종목 차트 (2026-11-27) ------------------------------ */

export type TaTf = '1d' | '4h';

/** 봉 하나. 시가 · 고가 · 저가 · 종가는 빠진 봉을 버리고 보낸다. 거래량만 null 일 수 있다 */
export interface TaBarPoint {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number | null;
}

export interface TaBarsResult {
  /** 화면에 쓰는 이름 */
  name: string;
  /** 거래소 코드 — TSLA, 005930, 지수는 카탈로그 기호 */
  code: string;
  /** 카탈로그에 있는 항목이면 그 id */
  assetId: string | null;
  market: 'us' | 'kr';
  currency: 'USD' | 'KRW' | null;
  /** 가격 소수 자리 */
  precision: number;
  tf: TaTf;
  bars: TaBarPoint[];
  /** 4시간봉일 때 1년선을 내는 일봉 종가. 일봉이면 null (bars 로 낸다) */
  daily: { t: number; c: number }[] | null;
  /** 거래소 시간대(초) — 날짜를 가르는 데만 쓴다 */
  gmtoffset: number;
  source: DataSource;
  mode: DataMode;
  fetchedAt: string;
  /**
   * 미국 쫄탐지수 일별 값 (2026-11-28) — 2026-11-29 부터 종목 쫄탐의 재료가 아니라 ▲ ▼ 의 시장 꼬리표에만 쓴다.
   * 봉과 같은 어댑터에서 받는다(DEMO · LIVE 를 섞지 않음). 받지 못하면 null 이고 moodNote 에 까닭 — 꼬리표만 빠진다.
   */
  mood?: { market: 'us'; t: number[]; v: (number | null)[] } | null;
  moodNote?: string | null;
}

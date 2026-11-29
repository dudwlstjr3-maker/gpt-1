'use client';

/**
 * 홈 — '시장 지수' 판 (2026-11-28, GPT 시안 #24 을 실제 앱으로).
 * 예전 홈(쫄탐 계기판 · 오늘 한 줄 · 광장 입구 · 시세와 시장 흐름 · 일정과 뉴스)과 '지수' 탭을 이 한 화면으로 합쳤다.
 * 심리 상세는 '지수 분석 보기' 로 이 자리에서 펼친다(옛 주소 /fng/us 도 그대로 열린다).
 */

import { useData } from '@/components/providers/DataProvider';
import { MarketDesk } from '@/components/market/MarketDesk';
import { ErrorState } from '@/components/ui/States';

export default function HomePage() {
  const { snapshot, initialLoading, error, refresh } = useData();

  if (snapshot?.fatalError) {
    return (
      <div className="px-3 pt-4">
        <ErrorState
          title="전체 데이터를 불러오지 못했습니다"
          message={snapshot.fatalError}
          onRetry={refresh}
        />
        <p className="mt-3 text-[12.5px] text-muted">
          더보기 → DEMO 시나리오에서 다른 상태로 전환할 수 있습니다.
        </p>
      </div>
    );
  }

  if (!snapshot && !initialLoading && error) {
    return (
      <div className="px-3 pt-4">
        <ErrorState title="서버에 연결하지 못했습니다" message={error} onRetry={refresh} />
      </div>
    );
  }

  return <MarketDesk />;
}

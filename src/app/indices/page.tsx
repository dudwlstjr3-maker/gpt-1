import { redirect } from 'next/navigation';

/**
 * 옛 '지수' 탭 (/indices) — 2026-11-28 홈 '시장 지수' 판으로 합쳤다(GPT 시안 #24).
 * 예전 주소로 들어오면 홈으로 보낸다. 지수 목록은 홈의 '시장별 시세' 에 있다.
 */
export default function IndicesPage() {
  redirect('/');
}

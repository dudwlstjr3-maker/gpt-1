# Yahoo chart API 시험 결과

- 시각: 2026-11-29 01:16 UTC (미국 장 마감 후 주말 — 마지막 봉은 2026-11-27 금)
- 장소: 이 저장소 작업용 클라우드 컨테이너 (에이전트 프록시 경유). **Vercel 에서 잰 값이 아니다.**
- 방법: `curl -sS -A "<UA>"`. `-A ""` 는 User-Agent 헤더를 아예 보내지 않는다.
- 시각은 모두 UTC ISO. "점 수" = `chart.result[0].timestamp` 길이.

| # | URL (query1.finance.yahoo.com/v8/finance/chart/…) | UA | HTTP | 점 수 | 첫 시각 | 마지막 시각 | 오류 |
|---|---|---|---|---|---|---|---|
| 1 | `%5EGSPC?range=1y&interval=1h&includePrePost=false` | 없음 | 429 | – | – | – | 본문 `Too Many Requests` (JSON 아님) |
| 1 | 〃 | Mozilla/5.0 | 200 | 1751 | 2025-11-28T14:30:00Z | 2026-11-27T18:00:00Z | – |
| 2 | `%5EGSPC?range=2y&interval=1h&includePrePost=false` | 없음 | 429 | – | – | – | 〃 |
| 2 | 〃 | Mozilla/5.0 | 200 | 3488 | 2024-11-29T14:30:00Z | 2026-11-27T18:00:00Z | – |
| 3 | `%5EGSPC?range=730d&interval=1h&includePrePost=false` | 없음 | 429 | – | – | – | 〃 |
| 3 | 〃 | Mozilla/5.0 | 200 | 5096 | 2024-01-02T14:30:00Z | 2026-11-27T18:00:00Z | – |
| 4 | `%5EGSPC?range=10y&interval=1d&includePrePost=false` | 없음 | 429 | – | – | – | 〃 |
| 4 | 〃 | Mozilla/5.0 | 200 | 2514 | 2016-11-28T14:30:00Z | 2026-11-27T14:30:00Z | – |
| 5 | `005930.KS?range=2y&interval=1h&includePrePost=false` | 없음 | 429 | – | – | – | 〃 |
| 5 | 〃 | Mozilla/5.0 | 200 | 2917 | 2024-11-28T00:00:00Z | 2026-11-27T06:00:00Z | – |
| 6 | `TSLA?range=5y&interval=1d` | 없음 | 429 | – | – | – | 〃 |
| 6 | 〃 | Mozilla/5.0 | 200 | 1255 | 2021-11-29T14:30:00Z | 2026-11-27T14:30:00Z | – |

Node 내장 fetch (헤더 지정 없음 — undici 가 `User-Agent: node` 를 붙인다), #1:
`node -e "fetch(URL).then(r=>console.log(r.status))"` → **200**

## 읽는 법 (관찰만)

- User-Agent 헤더가 **없으면** 6개 모두 429, 본문은 JSON 이 아닌 `Too Many Requests`. 아무 UA(`Mozilla/5.0`, `node`)라도 있으면 200.
  → 서버 코드에서 응답을 바로 `JSON.parse` 하면 UA 없는 요청은 파싱 오류로 보인다.
- `1h` 는 `1y`·`2y`·`730d` 모두 오류 없이 돌아왔다. `730d` 가 `2y` 보다 점이 많고 2024-01-02 부터 시작하는 것은 이상하지만 실제로 받은 값 그대로다.
- 여기서 200 이라고 Vercel 에서도 200 이라는 보장은 없다. Yahoo 는 데이터센터 IP 대역별로 다르게 막기도 하므로, Vercel 함수 안에서 같은 요청의 상태 코드와 본문 앞부분을 로그로 남겨 보는 것이 다음 확인이다.

# 종목 전체 목록 (검색용)

검색창에서 이름·코드로 종목을 찾기 위한 **사실 목록**이다. 이름과 코드(·시장·ETF 여부)만 담고, 가격이나 평가는 없다.
손으로 고치지 말고 스크립트를 다시 돌려 만든다:

```bash
node scripts/build-listings.mjs        # kr + us
node scripts/build-listings.mjs us     # 하나만
```

한 원천이 실패하면 그 파일은 건드리지 않고(기존 것 유지) 종료 코드 1로 끝난다.

## 원천

| 파일 | 원천 | URL |
|---|---|---|
| `kr.json` | KRX KIND 상장법인목록 (EUC-KR HTML 표) | KOSPI `https://kind.krx.co.kr/corpgeneral/corpList.do?method=download&searchType=13&marketType=stockMkt`<br>KOSDAQ `https://kind.krx.co.kr/corpgeneral/corpList.do?method=download&searchType=13&marketType=kosdaqMkt` |
| `us.json` | NASDAQ Trader Symbol Directory (파이프 구분) | `https://www.nasdaqtrader.com/dynamic/SymDir/nasdaqlisted.txt`<br>`https://www.nasdaqtrader.com/dynamic/SymDir/otherlisted.txt` |

## 현재 상태 (내려받은 시각 2026-11-29 01:16 UTC)

| 파일 | 행 수 | 구성 |
|---|---|---|
| `us.json` | 12,003 | 주식 6,177 / ETF 5,826 · 거래소 Q 4,887 · P 2,772 · N 2,372 · Z 1,681 · A 272 · F 19 |
| `kr.json` | **없음** | 이 시각 KIND 가 이 환경의 요청에 HTTP 403 (Akamai Access Denied) 을 돌려줘 만들지 못했다. KIND 에 닿는 곳에서 스크립트를 다시 돌리면 생긴다. |

## 형식

- `kr.json`: `[{"c":"005930","n":"삼성전자","m":"KS"}, …]` — c 6자리 종목코드(0 채움), m `KS`=KOSPI / `KQ`=KOSDAQ, 코드순.
- `us.json`: `[{"s":"AAPL","n":"Apple Inc.","x":"Q","e":0}, …]` — 심볼순.
  - s: Yahoo 식 심볼 (`BRK.B`·`BRK B` → `BRK-B`).
  - n: 증권 설명을 뗀 회사명 (` - Common Stock`, ` Ordinary Shares`, ` American Depositary Shares…` 등을 그 자리부터 잘라 냄, ` - Class A Common Stock` → ` Class A`, 대소문자 무시).
  - x: `Q`=nasdaqlisted, 그 밖은 otherlisted 의 Exchange 코드 (N·A·P·Z·V, 실제 자료에는 F 도 있음).
  - e: ETF 이면 1.
  - 뺀 것: Test Issue=Y, 심볼에 `$` (우선주), 이름에 Warrant·Right·Unit 이 든 것. 단 나스닥 상장 우선주(예: `AGNCL`)는 심볼에 `$` 가 없어 남아 있고 이름도 긴 설명 그대로다.
- 한 줄에 한 항목인 JSON 배열 (항목 자체는 공백 없는 압축형 — diff 를 읽기 위해).

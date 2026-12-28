# @byul/mcp

중요도, 감성, 종목 코드가 붙은 시장 뉴스 제목과 공공 금융 데이터를 AI 앱에서 씁니다. 로컬(stdio) MCP 서버만 실행하는 앱을 byul.ai MCP 서버에 연결하는 패키지입니다.

[English](README.md) | [문서](https://docs.byul.ai/ko/mcp-server) | [요금](https://byul.ai/developers#pricing)

## 이 패키지가 필요한 경우

대부분의 도구는 `https://data.byul.ai/mcp`에 바로 연결할 수 있고, 그 방법이 더 낫습니다. [Claude Code, Codex, Cursor, VS Code 설정](https://docs.byul.ai/ko/mcp-server)을 보세요.

설정 파일로 로컬 서버만 실행하는 앱이나 API 키 헤더를 넣을 곳이 없는 앱에서 이 패키지를 씁니다. Claude 데스크톱 앱의 `claude_desktop_config.json`이 이런 방식입니다. Claude는 이 패키지 없이 [맞춤 커넥터](https://docs.byul.ai/ko/mcp-server)로도 연결할 수 있습니다.

## 설정

1. [대시보드](https://byul.ai/developers/dashboard)에서 키를 만듭니다. 무료로 월 50회 쓸 수 있습니다.
2. 앱에 서버를 추가합니다. Claude 데스크톱 앱은 설정 > 개발자 > 구성 편집에서 엽니다.

```json
{
  "mcpServers": {
    "byul": {
      "command": "npx",
      "args": ["-y", "@byul/mcp"],
      "env": { "BYUL_API_KEY": "YOUR_API_KEY" }
    }
  }
}
```

3. 앱을 다시 시작하고 "지금 시장을 움직이는 뉴스가 뭐야?"라고 묻습니다.

Node.js 18.17 이상이 필요합니다.

## 도구

| 도구 | 쓰는 경우 |
| --- | --- |
| `get_latest_news` | 최신 뉴스, 또는 지난 호출 뒤에 들어온 뉴스 |
| `search_news` | 종목, 분류, 중요도, 출처, 시간으로 찾기 |
| `list_datasets` | 공공 금융 데이터의 종류, 한계, 출처 |
| `get_market_data` | 내부자 거래, 국채 입찰 같은 데이터 한 종류 |
| `get_usage` | 이번 달 남은 호출 수와 초기화 시각 |

도구는 서버에서 받아 오므로 패키지를 올리지 않아도 새 도구가 보입니다.

## 0.1.x에서 올리기

0.1.x는 없어진 API를 부르기 때문에 작동하지 않습니다.

1. [대시보드](https://byul.ai/developers/dashboard)에서 키를 새로 만들어 `BYUL_API_KEY`를 바꿉니다. 예전 키는 쓸 수 없습니다.
2. 설정의 `@byul/mcp`를 `@byul/mcp@latest`로 바꿉니다. `@latest`가 없으면 npx가 저장해 둔 옛 버전을 계속 실행할 수 있습니다.
3. 앱을 다시 시작합니다. `news_fetch`는 `get_latest_news`와 `search_news`로 바뀌었습니다.

## 문제 해결

| 메시지 | 해결 |
| --- | --- |
| `BYUL_API_KEY is not set` | 설정의 `env`에 키를 넣고 앱을 다시 시작합니다 |
| `The byul.ai API key is missing, invalid or revoked` | 키를 다시 복사하거나 대시보드에서 새로 만듭니다 |
| `Could not get a response from data.byul.ai` | 네트워크나 프록시를 확인하고 다시 시도합니다 |

자세한 내용은 [문제 해결](https://docs.byul.ai/ko/mcp-server/troubleshooting)에 있습니다. 문의: [byul.ai/contact](https://byul.ai/contact)

## 라이선스

MIT. 데이터 사용에는 [개발자 API 이용약관](https://byul.ai/developers/terms)이 적용됩니다.

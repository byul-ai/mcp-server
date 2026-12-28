# @byul/mcp

Market news headlines with importance, sentiment and ticker symbols, plus public financial data, for AI apps. This package connects apps that run local (stdio) MCP servers to the byul.ai MCP server.

[한국어](README.ko.md) | [Documentation](https://docs.byul.ai/mcp-server) | [Pricing](https://byul.ai/developers#pricing)

## Do you need this package?

Most tools can connect to `https://data.byul.ai/mcp` directly, and that is the better choice. See the setup for [Claude Code, Codex, Cursor and VS Code](https://docs.byul.ai/mcp-server).

Use this package when your app only starts local servers from a config file, or has no place to enter an API key header. The `claude_desktop_config.json` file of Claude Desktop works this way. Claude can also connect without this package, through a [custom connector](https://docs.byul.ai/mcp-server).

## Setup

1. Create a key in the [dashboard](https://byul.ai/developers/dashboard). The free plan includes 50 requests a month.
2. Add the server to your app. For Claude Desktop, open Settings > Developer > Edit Config:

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

3. Restart the app and ask "What is moving the market right now?"

Requires Node.js 18.17 or later.

## Tools

| Tool | Use |
| --- | --- |
| `get_latest_news` | Latest headlines, or what arrived since the last call |
| `search_news` | Headlines by ticker, category, importance, source or time |
| `list_datasets` | Available public financial datasets, their limits and sources |
| `get_market_data` | One dataset, such as insider trades or Treasury auctions |
| `get_usage` | Requests left this month and the reset time |

The tools come from the server, so new ones appear without updating this package.

## Upgrading from 0.1.x

Versions 0.1.x call an API that no longer exists and do not work.

1. Create a new key in the [dashboard](https://byul.ai/developers/dashboard) and replace `BYUL_API_KEY`. Old keys are not accepted.
2. Change `@byul/mcp` in your config to `@byul/mcp@latest`. Without `@latest`, npx can keep running the old version it saved.
3. Restart the app. `news_fetch` is replaced by `get_latest_news` and `search_news`.

## Troubleshooting

| Message | Fix |
| --- | --- |
| `BYUL_API_KEY is not set` | Add the key to `env` in the config, then restart the app |
| `The byul.ai API key is missing, invalid or revoked` | Copy the key again, or create a new one in the dashboard |
| `Could not get a response from data.byul.ai` | Check the network or proxy, then try again |

More in [Troubleshooting](https://docs.byul.ai/mcp-server/troubleshooting). Questions: [byul.ai/contact](https://byul.ai/contact)

## License

MIT. Use of the data is covered by the [Developer API terms](https://byul.ai/developers/terms).

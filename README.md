# Polyrouter MCP

Comprehensive Model Context Protocol (MCP) server for [Polyrouter](https://polyrouter.io) - a unified API for prediction market platforms.

Query and analyze markets across **Polymarket, Kalshi, Limitless, and Manifold** through a single unified interface.

## Features

- **20+ MCP Tools** covering all major Polyrouter API endpoints
- **Unified Market Access** across multiple prediction platforms
- **Real-time Data** including current prices, orderbooks, and trades
- **Sports Markets** - games, awards, and futures for NFL, NBA, NHL, MLB
- **User Profiles** - trading metrics and transaction history
- **Historical Data** - OHLC price history and orderbook snapshots
- **Search & Filtering** - powerful market search and filtering capabilities
- **Fast & Modern** - built with Bun runtime and TypeScript

## Prerequisites

- **Bun** >= 1.0.0 ([Install Bun](https://bun.sh))
- **Polyrouter API Key** (free from [https://polyrouter.io](https://polyrouter.io))

## Setup

### 1. Install Dependencies

```bash
bun install
```

### 2. Configure API Credentials

Copy the example environment file and add your API key:

```bash
cp .env.example .env
```

Edit `.env` and add your Polyrouter API key:

```env
POLYROUTER_API_KEY=your_actual_api_key_here
POLYROUTER_BASE_URL=https://api.polyrouter.io
```

### 3. Build the Project

```bash
bun run build
```

### 4. Run the Server

```bash
bun run start
```

Or for development with auto-rebuild:

```bash
bun run dev
```

## Claude Code Integration

Add the server to your Claude Code configuration in `~/.claude.json`:

```json
{
  "mcpServers": {
    "polyrouter": {
      "command": "bun",
      "args": ["/Users/amir/Desktop/projects/mcp/polyrouter-mcp/dist/index.js"]
    }
  }
}
```

Then restart Claude Code to load the new MCP server.

## Available Tools

### Health & Information (2 tools)

- **polyrouter_health_check** - Check API health status and component health
- **polyrouter_get_api_info** - Get API information and list of available endpoints

### Markets (3 tools)

- **polyrouter_list_markets** - List/search prediction markets with filtering by platform, status, category
  - Parameters: `limit`, `cursor`, `platform`, `status`, `query`, `include_raw`

- **polyrouter_get_market** - Get detailed information for a specific market including current prices
  - Parameters: `id` (required), `platform`, `include_raw`

- **polyrouter_get_market_orderbook** - Get real-time orderbook (bids/asks) for a market
  - Parameters: `id` (required), `platform`

### Events & Series (4 tools)

- **polyrouter_list_events** - List events with filtering and pagination
  - Parameters: `limit`, `cursor`, `platform`, `category`, `status`, `query`, `include_raw`, `include_nested`

- **polyrouter_get_event** - Get event details with associated markets
  - Parameters: `id` (required), `platform`

- **polyrouter_list_series** - List series (event collections) with filtering
  - Parameters: `limit`, `cursor`, `platform`, `category`, `status`, `query`, `include_raw`, `include_nested`

- **polyrouter_get_series** - Get series details with associated events
  - Parameters: `id` (required), `platform`

### Platforms & Search (2 tools)

- **polyrouter_list_platforms** - List all available platforms with health status and supported features

- **polyrouter_search** - Search for markets across all platforms by keyword
  - Parameters: `q` (required), `limit`, `platform`

### Trades & Orderbooks (2 tools)

- **polyrouter_get_trades** - Get historical trades for a market
  - Parameters: `market_id` (required), `limit`, `cursor`, `takerOnly`

- **polyrouter_get_historical_orderbook** - Get historical orderbook snapshots (collected every 30 minutes)
  - Parameters: `market_id` (required), `start_time` (required), `end_time` (required), `platform`, `limit`

### Sports - Games (2 tools)

- **polyrouter_list_games** - List sports games (NFL, NBA, NHL, MLB) with market data
  - Parameters: `league` (required), `start_date`, `end_date`, `teams`, `status`, `platform`, `market_type`, `odds_format`, `limit`, `offset`, `sort`

- **polyrouter_get_game** - Get detailed game information with market data from all platforms
  - Parameters: `id` (required), `platform`, `market_type`, `odds_format`

### Sports - Awards (2 tools)

- **polyrouter_list_awards** - List award markets (MVP, DPOY, OPOY, etc.)
  - Parameters: `league` (required), `award_type`, `season`, `platform`, `odds_format`, `limit`, `cursor`

- **polyrouter_get_award** - Get award details with market data from all platforms
  - Parameters: `id` (required), `platform`, `odds_format`

### Sports - Futures (2 tools)

- **polyrouter_list_futures** - List futures markets (championships, division winners, etc.)
  - Parameters: `league` (required), `future_type`, `season`, `platform`, `odds_format`, `limit`, `cursor`

- **polyrouter_get_future** - Get future details with market data from all platforms
  - Parameters: `id` (required), `platform`, `odds_format`

### Sports - League Info (1 tool)

- **polyrouter_get_league_info** - Get information about sports leagues (NFL, NBA, NHL, MLB)
  - Parameters: `league` (optional), `include_teams`

### Profiles (2 tools)

- **polyrouter_get_profile** - Get user profile and trading metrics from Kalshi or Polymarket
  - Parameters: `platform` (required), `user` (required), `include_metrics`
  - Note: Use nickname for Kalshi, wallet address for Polymarket

- **polyrouter_get_profile_trades** - Get user trade history
  - Parameters: `platform` (required), `user` (required), `limit`, `cursor`

### Price History (1 tool)

- **polyrouter_get_price_history** - Get historical OHLC price data for markets
  - Parameters: `market_ids` (required), `start_ts` (required), `end_ts` (required), `interval`, `limit`
  - Intervals: `1m`, `5m`, `1h`, `4h`, `1d`

## Platform Support

| Platform | Markets | Events | Series | Games | Awards | Futures | Trades | Orderbook |
|----------|---------|--------|--------|-------|--------|---------|--------|-----------|
| Polymarket | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Kalshi | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Limitless | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Manifold | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |

## Usage Examples

### List Markets on Polymarket

```
User: What are the top prediction markets on Polymarket?

Claude will use:
- Tool: polyrouter_list_markets
- Parameters: platform=polymarket, limit=10
```

### Search for Crypto Markets

```
User: Find all bitcoin-related prediction markets

Claude will use:
- Tool: polyrouter_search
- Parameters: q="bitcoin", limit=20
```

### Get Sports Market

```
User: What are the current odds for the Super Bowl?

Claude will use:
- Tool: polyrouter_list_futures
- Parameters: league=nfl, future_type=championship
- Or: polyrouter_get_future with specific ID
```

### Get User Trading History

```
User: Show me trader123's recent trades on Kalshi

Claude will use:
- Tool: polyrouter_get_profile_trades
- Parameters: platform=kalshi, user=trader123, limit=50
```

### Historical Price Analysis

```
User: Get 24-hour price history for market ID 524153 in 1-hour intervals

Claude will use:
- Tool: polyrouter_get_price_history
- Parameters: market_ids=524153, start_ts=<24-hours-ago>, end_ts=<now>, interval=1h
```

## API Base URLs

- **Production**: `https://api.polyrouter.io`
- **Local Development**: `http://localhost:3000`

Change the URL via `POLYROUTER_BASE_URL` environment variable.

## Rate Limits

Rate limits depend on your Polyrouter API tier. Check [polyrouter.io](https://polyrouter.io) for details.

## Error Handling

All tools include comprehensive error handling:
- HTTP errors are caught and reported clearly
- Missing required parameters are validated with Zod
- API responses are formatted as readable JSON

## Development

### Type Checking

```bash
bun run type-check
```

### Project Structure

```
polyrouter-mcp/
├── src/
│   └── index.ts          # Main MCP server with all tools
├── dist/                 # Compiled JavaScript (generated)
├── .env                  # Configuration (gitignored)
├── .env.example          # Configuration template
├── package.json          # Dependencies
├── tsconfig.json         # TypeScript config
└── README.md            # This file
```

## Technology Stack

- **Runtime**: Bun (modern, fast JavaScript runtime)
- **Language**: TypeScript with strict mode
- **Protocol**: Model Context Protocol (MCP)
- **Validation**: Zod
- **API Client**: Native fetch API (built into Bun)

## Getting API Keys

1. Visit [https://polyrouter.io](https://polyrouter.io)
2. Sign up for a free account
3. Generate an API key in your dashboard
4. Add it to `.env` as `POLYROUTER_API_KEY`

## Troubleshooting

### API Key Not Set

```
Error: POLYROUTER_API_KEY environment variable not set
```

Make sure you've created `.env` file with your API key:

```bash
cp .env.example .env
# Edit .env with your API key
```

### Connection Failed

Check that:
1. Your API key is valid
2. The API URL is correct (check `POLYROUTER_BASE_URL`)
3. You have internet connectivity
4. The Polyrouter API is operational

### Server Won't Start

Ensure all dependencies are installed:

```bash
bun install
```

And TypeScript compiles without errors:

```bash
bun run type-check
```

## Contributing

To extend this MCP server with additional features:

1. Edit `src/index.ts`
2. Add new tools using the `server.tool()` pattern
3. Test with `bun run dev`
4. Rebuild with `bun run build`

## License

MIT

## Support

For issues with the MCP server, check this repository's issues.
For issues with Polyrouter API, visit [https://polyrouter.io](https://polyrouter.io)

## Acknowledgments

Built with [Polyrouter API](https://polyrouter.io) and [Model Context Protocol](https://modelcontextprotocol.io)

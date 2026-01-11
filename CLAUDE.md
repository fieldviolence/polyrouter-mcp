# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
bun install          # Install dependencies
bun run build        # Build to dist/
bun run dev          # Run in development mode (no build)
bun run start        # Run built version
bun run type-check   # TypeScript type checking
```

## Architecture

This is a Model Context Protocol (MCP) server that provides:
1. **Unified read access** to prediction market platforms via the Polyrouter API (Polymarket, Kalshi, Limitless, Manifold)
2. **Direct trading capabilities** on Kalshi and Polymarket via their official SDKs

### File Structure

```
src/
├── index.ts              # Main MCP server + all tool definitions
├── trading/
│   ├── types.ts          # Shared trading interfaces
│   ├── kalshi.ts         # Kalshi SDK wrapper
│   ├── polymarket.ts     # Polymarket CLOB client wrapper
│   └── unified.ts        # Unified router + order preview state
```

### Tool Pattern

Each tool follows this pattern:

```typescript
server.tool(
  "tool_name",
  "Description",
  { /* Zod schema for params */ },
  async (params) => {
    const data = await makeRequest("/endpoint", params);
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  }
);
```

## Environment Variables

Create a `.env` file with:

```bash
# Required - Polyrouter API (for market data)
POLYROUTER_API_KEY=xxx
POLYROUTER_BASE_URL=https://api-v2.polyrouter.io  # Optional, defaults to production

# Optional - Kalshi Trading
KALSHI_API_KEY=xxx
KALSHI_API_SECRET=xxx   # RSA private key - see note below

# Optional - Polymarket Trading
POLYMARKET_PRIVATE_KEY=xxx           # Ethereum private key (with 0x prefix)
POLYMARKET_FUNDER_ADDRESS=xxx        # Your Polymarket profile address (optional)
```

### Kalshi RSA Key Format

The Kalshi API secret is an RSA private key. In `.env` files, you **must** put the entire key on a single line with literal `\n` characters:

```bash
KALSHI_API_SECRET=-----BEGIN RSA PRIVATE KEY-----\nMIIEow...\n-----END RSA PRIVATE KEY-----
```

The trading client automatically converts `\n` to actual newlines when loading.

## Trading Tools

### Two-Step Order Flow

Orders use a preview-then-confirm flow for safety:

1. **`preview_order`** - Creates an order preview with estimated costs. Returns a `preview_id` valid for 60 seconds.
2. **`confirm_order`** - Executes the previewed order using the `preview_id`.

### Order Management

- `cancel_order` - Cancel a specific order
- `cancel_all_orders` - Cancel all open orders (optionally for a specific market)
- `get_orders` - Get open/all orders
- `amend_order` - Modify order price/size (Kalshi only)

### Portfolio

- `get_balance` - Account balance
- `get_positions` - Current positions
- `get_fills` - Trade history

## Adding New Tools

1. Add a new `server.tool()` call in `src/index.ts`
2. Define parameters using Zod schemas (use `z.string()` for all params, even numbers)
3. For market data: use `makeRequest()` helper
4. For trading: use the unified trading interface in `src/trading/unified.ts`
5. Return JSON-stringified response in the standard content format

## Testing Notes

### Kalshi Trading (Verified Working)
- `get_balance` - Returns available/reserved/total in USD
- `preview_order` + `confirm_order` - Two-step flow works, orders can partially fill
- `get_orders` - Shows all orders with fill status
- `get_fills` - Trade history
- Limit orders sit in the book until filled; market orders execute immediately

### Polymarket Trading
- Requires Ethereum wallet private key
- Uses Polygon network for settlement
- Polymarket requires wallet approval before first trade (done via their web UI)

### Common Patterns
- Use `search_markets` with platform filter to find markets: `search_markets(q="Trump", platform="kalshi")`
- Market IDs are platform-specific (e.g., `KXGREENLAND-29` for Kalshi)
- Prices are decimals 0-1 representing probability (0.37 = 37¢ per contract)
- Each contract pays $1 if the outcome is Yes

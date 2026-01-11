import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import * as trading from "./trading/unified.js";
import type { Platform, Side, OrderType } from "./trading/types.js";

// Load environment variables from the package directory
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, "..", ".env") });

const baseURL = process.env.POLYROUTER_BASE_URL || "https://api.polyrouter.io";
const apiKey = process.env.POLYROUTER_API_KEY;

if (!apiKey) {
  console.error("Error: POLYROUTER_API_KEY environment variable not set");
  process.exit(1);
}

// Type assertion after the check above guarantees apiKey is defined
const API_KEY: string = apiKey;

// Initialize MCP server
const server = new McpServer({
  name: "polyrouter-mcp",
  version: "1.0.0",
});

// ===================
// HTTP CLIENT HELPER
// ===================

async function makeRequest(
  endpoint: string,
  params?: Record<string, any>
): Promise<any> {
  const url = new URL(endpoint, baseURL);

  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        url.searchParams.append(key, String(value));
      }
    });
  }

  const response = await fetch(url.toString(), {
    headers: {
      "X-API-Key": API_KEY,
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`HTTP ${response.status}: ${text}`);
  }

  return response.json();
}

// ===================
// HEALTH & INFO TOOLS
// ===================

server.tool(
  "health_check",
  "Check API health status including database connectivity, uptime, and version",
  {},
  async () => {
    try {
      const data = await makeRequest("/health");
      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  "get_api_info",
  "Get API information including version and list of available endpoints",
  {},
  async () => {
    try {
      const data = await makeRequest("/");
      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error}` }],
        isError: true,
      };
    }
  }
);

// ===================
// MARKETS TOOLS
// ===================

server.tool(
  "list_markets",
  "List prediction markets from Polymarket, Kalshi, Limitless, and Manifold with filtering and pagination",
  {
    limit: z
      .string()
      .optional()
      .describe("Number of markets to return (max 100)"),
    cursor: z.string().optional().describe("Pagination cursor from previous response"),
    platform: z
      .enum(["polymarket", "kalshi", "limitless", "manifold"])
      .optional()
      .describe("Filter by specific platform"),
    status: z
      .enum(["open", "closed", "resolved", "paused", "unopened"])
      .optional()
      .describe("Filter by market status"),
    query: z
      .string()
      .optional()
      .describe("Search query to filter markets"),
    include_raw: z
      .enum(["true", "false"])
      .optional()
      .describe("Include raw platform response data"),
  },
  async (params) => {
    try {
      const data = await makeRequest("/markets", params);
      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  "get_market",
  "Get detailed information about a specific market including current prices and outcomes",
  {
    id: z.string().describe("Market ID (e.g., KXELONMARS-99)"),
    platform: z
      .enum(["polymarket", "kalshi", "limitless", "manifold"])
      .optional()
      .describe("Specify platform to search"),
    include_raw: z
      .enum(["true", "false"])
      .optional()
      .describe("Include raw platform data"),
  },
  async (params) => {
    try {
      const { id, ...queryParams } = params;
      const data = await makeRequest(`/markets/${id}`, queryParams);
      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  "get_orderbook",
  "Get real-time orderbook with bids and asks for a specific market",
  {
    id: z.string().describe("Market ID"),
    platform: z
      .enum(["polymarket", "kalshi", "limitless", "manifold"])
      .optional()
      .describe("Specify platform to search"),
  },
  async (params) => {
    try {
      const { id, ...queryParams } = params;
      const data = await makeRequest(`/markets/${id}/orderbook`, queryParams);
      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error}` }],
        isError: true,
      };
    }
  }
);

// ===================
// EVENTS TOOLS
// ===================

server.tool(
  "list_events",
  "List events (groups of related markets) with filtering and pagination",
  {
    limit: z
      .string()
      .optional()
      .describe("Number of events to return (max 100)"),
    cursor: z.string().optional().describe("Pagination cursor"),
    platform: z
      .enum(["polymarket", "kalshi", "limitless", "manifold"])
      .optional()
      .describe("Filter by platform"),
    category: z.string().optional().describe("Filter by category"),
    status: z
      .enum(["open", "closed", "resolved", "paused", "unopened"])
      .optional()
      .describe("Filter by status"),
    query: z.string().optional().describe("Search query to filter events"),
    include_raw: z
      .enum(["true", "false"])
      .optional()
      .describe("Include raw platform data"),
    include_nested: z
      .enum(["true", "false"])
      .optional()
      .describe("Include nested markets data"),
  },
  async (params) => {
    try {
      const data = await makeRequest("/events", params);
      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  "get_event",
  "Get detailed information about a specific event including all associated markets",
  {
    id: z.string().describe("Event ID"),
    platform: z
      .enum(["polymarket", "kalshi", "limitless", "manifold"])
      .optional()
      .describe("Specify platform"),
  },
  async (params) => {
    try {
      const { id, ...queryParams } = params;
      const data = await makeRequest(`/events/${id}`, queryParams);
      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error}` }],
        isError: true,
      };
    }
  }
);

// ===================
// SERIES TOOLS
// ===================

server.tool(
  "list_series",
  "List series (collections of related events) with filtering and pagination",
  {
    limit: z
      .string()
      .optional()
      .describe("Number of series to return (max 100)"),
    cursor: z.string().optional().describe("Pagination cursor"),
    platform: z
      .enum(["polymarket", "kalshi", "limitless", "manifold"])
      .optional()
      .describe("Filter by platform"),
    category: z.string().optional().describe("Filter by category"),
    status: z
      .enum(["open", "closed", "resolved", "paused", "unopened"])
      .optional()
      .describe("Filter by status"),
    query: z.string().optional().describe("Search query to filter series"),
    include_raw: z
      .enum(["true", "false"])
      .optional()
      .describe("Include raw platform data"),
    include_nested: z
      .enum(["true", "false"])
      .optional()
      .describe("Include nested events data"),
  },
  async (params) => {
    try {
      const data = await makeRequest("/series", params);
      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  "get_series",
  "Get detailed information about a specific series including all associated events",
  {
    id: z.string().describe("Series ID"),
    platform: z
      .enum(["polymarket", "kalshi", "limitless", "manifold"])
      .optional()
      .describe("Specify platform"),
  },
  async (params) => {
    try {
      const { id, ...queryParams } = params;
      const data = await makeRequest(`/series/${id}`, queryParams);
      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error}` }],
        isError: true,
      };
    }
  }
);

// ===================
// PLATFORMS TOOL
// ===================

server.tool(
  "list_platforms",
  "Get all available prediction market platforms (Polymarket, Kalshi, Limitless, Manifold) with their status",
  {},
  async () => {
    try {
      const data = await makeRequest("/platforms");
      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error}` }],
        isError: true,
      };
    }
  }
);

// ===================
// SEARCH TOOL
// ===================

server.tool(
  "search_markets",
  "Search for markets across all prediction market platforms by keyword",
  {
    q: z.string().describe("Search query string"),
    limit: z
      .string()
      .optional()
      .describe("Number of results to return (max 100)"),
    platform: z
      .enum(["polymarket", "kalshi", "limitless", "manifold"])
      .optional()
      .describe("Filter by specific platform"),
  },
  async (params) => {
    try {
      const data = await makeRequest("/search", params);
      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error}` }],
        isError: true,
      };
    }
  }
);

// ===================
// TRADES TOOL
// ===================

server.tool(
  "get_trades",
  "Get historical trade data for a specific market with pagination",
  {
    market_id: z.string().describe("Market ID"),
    limit: z
      .string()
      .optional()
      .describe("Number of trades to return (max 1000)"),
    cursor: z.string().optional().describe("Pagination cursor"),
    takerOnly: z
      .enum(["true", "false"])
      .optional()
      .describe("Filter to taker-only trades (Polymarket only)"),
  },
  async (params) => {
    try {
      const data = await makeRequest("/trades", params);
      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error}` }],
        isError: true,
      };
    }
  }
);

// ===================
// HISTORICAL ORDERBOOK TOOL
// ===================

server.tool(
  "get_historical_orderbook",
  "Get historical orderbook snapshots for a market within a time range (snapshots every 30 minutes)",
  {
    market_id: z.string().describe("Market ID"),
    start_time: z
      .string()
      .describe("Start timestamp in Unix milliseconds"),
    end_time: z.string().describe("End timestamp in Unix milliseconds"),
    platform: z
      .enum(["polymarket", "kalshi"])
      .optional()
      .describe("Platform (defaults to polymarket)"),
    limit: z
      .string()
      .optional()
      .describe("Maximum number of snapshots to return (max 500)"),
  },
  async (params) => {
    try {
      const data = await makeRequest("/historical-orderbook", params);
      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error}` }],
        isError: true,
      };
    }
  }
);

// ===================
// SPORTS - GAMES TOOLS
// ===================

server.tool(
  "list_games",
  "List upcoming and recent sports games with betting markets from NFL, NBA, NHL, or MLB",
  {
    league: z
      .enum(["nfl", "nba", "nhl", "mlb"])
      .describe("League to query (nfl, nba, nhl, or mlb)"),
    start_date: z.string().optional().describe("Start date (YYYY-MM-DD)"),
    end_date: z.string().optional().describe("End date (YYYY-MM-DD)"),
    teams: z
      .string()
      .optional()
      .describe("Comma-separated team abbreviations (e.g., KC,SF)"),
    status: z
      .enum(["not_started", "live", "finished"])
      .optional()
      .describe("Filter by game status"),
    platform: z
      .enum(["polymarket", "kalshi", "prophetx", "novig", "sxbet"])
      .optional()
      .describe("Filter by platform"),
    market_type: z
      .enum(["moneyline", "spread", "total", "prop"])
      .optional()
      .describe("Filter by market type"),
    odds_format: z
      .enum(["american", "decimal", "probability"])
      .optional()
      .describe("Odds format for response"),
    limit: z.string().optional().describe("Number of games to return (max 100)"),
    offset: z.string().optional().describe("Offset for pagination"),
    sort: z
      .enum(["date_asc", "date_desc"])
      .optional()
      .describe("Sort order by date"),
  },
  async (params) => {
    try {
      const data = await makeRequest("/list-games", params);
      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  "get_game",
  "Get detailed information about a specific game including market data from all platforms",
  {
    id: z
      .string()
      .describe(
        "Game ID (format: AwayTeamvHomeTeamYYYYMMDD@LEAGUE, e.g., KCvSF20250209@NFL)"
      ),
    platform: z
      .enum(["polymarket", "kalshi", "prophetx", "novig", "sxbet"])
      .optional()
      .describe("Filter by platform"),
    market_type: z
      .enum(["moneyline", "spread", "total", "prop"])
      .optional()
      .describe("Filter by market type"),
    odds_format: z
      .enum(["american", "decimal", "probability"])
      .optional()
      .describe("Odds format"),
  },
  async (params) => {
    try {
      const { id, ...queryParams } = params;
      const data = await makeRequest(`/games/${id}`, queryParams);
      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error}` }],
        isError: true,
      };
    }
  }
);

// ===================
// SPORTS - AWARDS TOOLS
// ===================

server.tool(
  "list_awards",
  "List sports award markets (MVP, DPOY, OPOY, etc.) for a league",
  {
    league: z
      .enum(["nfl", "nba", "nhl", "mlb"])
      .describe("League to query"),
    award_type: z
      .string()
      .optional()
      .describe("Filter by award type (mvp, dpoy, opoy, etc.)"),
    season: z.string().optional().describe("Season year"),
    platform: z
      .enum(["polymarket", "kalshi", "prophetx", "novig", "sxbet"])
      .optional()
      .describe("Filter by platform"),
    odds_format: z
      .enum(["american", "decimal", "probability"])
      .optional()
      .describe("Odds format"),
    limit: z.string().optional().describe("Number of awards to return (max 100)"),
    cursor: z.string().optional().describe("Pagination cursor"),
  },
  async (params) => {
    try {
      const data = await makeRequest("/list-awards", params);
      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  "get_award",
  "Get detailed information about a specific award including live market data from all platforms",
  {
    id: z.string().describe("Award ID (e.g., nfl_mvp_2024)"),
    platform: z
      .enum(["polymarket", "kalshi", "prophetx", "novig", "sxbet"])
      .optional()
      .describe("Filter by platform"),
    odds_format: z
      .enum(["american", "decimal", "probability"])
      .optional()
      .describe("Odds format"),
  },
  async (params) => {
    try {
      const { id, ...queryParams } = params;
      const data = await makeRequest(`/awards/${id}`, queryParams);
      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error}` }],
        isError: true,
      };
    }
  }
);

// ===================
// SPORTS - FUTURES TOOLS
// ===================

server.tool(
  "list_futures",
  "List futures markets (championship winners, division winners, etc.) for a league",
  {
    league: z
      .enum(["nfl", "nba", "nhl", "mlb"])
      .describe("League to query"),
    future_type: z
      .string()
      .optional()
      .describe("Filter by future type (championship, division, conference)"),
    season: z.string().optional().describe("Season year"),
    platform: z
      .enum(["polymarket", "kalshi", "prophetx", "novig", "sxbet"])
      .optional()
      .describe("Filter by platform"),
    odds_format: z
      .enum(["american", "decimal", "probability"])
      .optional()
      .describe("Odds format"),
    limit: z.string().optional().describe("Number of futures to return (max 100)"),
    cursor: z.string().optional().describe("Pagination cursor"),
  },
  async (params) => {
    try {
      const data = await makeRequest("/list-futures", params);
      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  "get_future",
  "Get detailed information about a specific futures market including live odds from all platforms",
  {
    id: z.string().describe("Future ID (e.g., nfl_superbowl_2025)"),
    platform: z
      .enum(["polymarket", "kalshi", "prophetx", "novig", "sxbet"])
      .optional()
      .describe("Filter by platform"),
    odds_format: z
      .enum(["american", "decimal", "probability"])
      .optional()
      .describe("Odds format"),
  },
  async (params) => {
    try {
      const { id, ...queryParams } = params;
      const data = await makeRequest(`/futures/${id}`, queryParams);
      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error}` }],
        isError: true,
      };
    }
  }
);

// ===================
// SPORTS - LEAGUE INFO TOOL
// ===================

server.tool(
  "get_league_info",
  "Get metadata about supported sports leagues including available endpoints and team information",
  {
    league: z
      .enum(["nfl", "nba", "nhl", "mlb"])
      .optional()
      .describe("Specific league to query (returns all if not specified)"),
    include_teams: z
      .enum(["true", "false"])
      .optional()
      .describe("Include team information in response"),
  },
  async (params) => {
    try {
      const data = await makeRequest("/league-info", params);
      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error}` }],
        isError: true,
      };
    }
  }
);

// ===================
// PROFILE TOOLS
// ===================

server.tool(
  "get_user_profile",
  "Get user profile information and trading metrics from Kalshi or Polymarket",
  {
    platform: z
      .enum(["kalshi", "polymarket"])
      .describe("Platform to query (kalshi or polymarket)"),
    user: z
      .string()
      .describe(
        "User identifier (nickname for Kalshi, wallet address for Polymarket)"
      ),
    include_metrics: z
      .enum(["true", "false"])
      .optional()
      .describe("Include trading metrics in response"),
  },
  async (params) => {
    try {
      const data = await makeRequest("/profile/info", params);
      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  "get_user_trades",
  "Get trade history for a user from Kalshi or Polymarket with pagination",
  {
    platform: z
      .enum(["kalshi", "polymarket"])
      .describe("Platform to query (kalshi or polymarket)"),
    user: z
      .string()
      .describe(
        "User identifier (nickname for Kalshi, wallet address for Polymarket)"
      ),
    limit: z.string().optional().describe("Number of trades to return (max 100)"),
    cursor: z.string().optional().describe("Pagination cursor"),
  },
  async (params) => {
    try {
      const data = await makeRequest("/profile/trades", params);
      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error}` }],
        isError: true,
      };
    }
  }
);

// ===================
// PRICE HISTORY TOOL
// ===================

server.tool(
  "get_price_history",
  "Get historical OHLC candlestick price data for one or more markets",
  {
    market_ids: z
      .string()
      .describe(
        "Comma-separated list of market IDs (max 10, e.g., 524153,KXELONMARS-99)"
      ),
    start_ts: z
      .string()
      .describe("Start timestamp in Unix seconds"),
    end_ts: z.string().describe("End timestamp in Unix seconds"),
    interval: z
      .enum(["1m", "5m", "1h", "4h", "1d"])
      .optional()
      .describe("Time interval for data points"),
    limit: z
      .string()
      .optional()
      .describe("Maximum number of points to return (max 5000)"),
  },
  async (params) => {
    try {
      const data = await makeRequest("/price-history", params);
      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error}` }],
        isError: true,
      };
    }
  }
);

// ===================
// TRADING TOOLS
// ===================

const platformEnum = z.enum(["kalshi", "polymarket"]);
const sideEnum = z.enum(["buy", "sell"]);
const orderTypeEnum = z.enum(["limit", "market"]);

server.tool(
  "preview_order",
  "Step 1 of order placement: Preview an order with estimated costs and fees. Returns a preview_id valid for 60 seconds.",
  {
    platform: platformEnum.describe("Trading platform (kalshi or polymarket)"),
    market_id: z.string().describe("Market ID or ticker"),
    side: sideEnum.describe("Order side (buy or sell)"),
    price: z.string().describe("Price (0-1 for probability, e.g., '0.65' for 65%)"),
    size: z.string().describe("Number of contracts"),
    order_type: orderTypeEnum.optional().default("limit").describe("Order type (limit or market)"),
  },
  async (params) => {
    try {
      const preview = await trading.previewOrder({
        platform: params.platform as Platform,
        market_id: params.market_id,
        side: params.side as Side,
        price: parseFloat(params.price),
        size: parseFloat(params.size),
        order_type: (params.order_type || "limit") as OrderType,
      });

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            message: "Order preview created. Call confirm_order with the preview_id to execute.",
            preview_id: preview.preview_id,
            expires_in_seconds: Math.round((preview.expires_at - Date.now()) / 1000),
            details: {
              platform: preview.platform,
              market_id: preview.market_id,
              market_title: preview.market_title,
              side: preview.side,
              price: preview.price,
              size: preview.size,
              order_type: preview.order_type,
              estimated_cost: preview.estimated_cost,
              estimated_fees: preview.estimated_fees,
              estimated_total: preview.estimated_total,
            },
          }, null, 2),
        }],
      };
    } catch (error: any) {
      return {
        content: [{ type: "text", text: `Error: ${error.message || error}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  "confirm_order",
  "Step 2 of order placement: Execute a previously previewed order. Must be called within 60 seconds of preview.",
  {
    preview_id: z.string().describe("Preview ID from preview_order"),
  },
  async (params) => {
    try {
      const result = await trading.confirmOrder(params.preview_id);

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            message: "Order executed successfully",
            order: result,
          }, null, 2),
        }],
      };
    } catch (error: any) {
      return {
        content: [{ type: "text", text: `Error: ${error.message || error}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  "cancel_order",
  "Cancel a specific order by ID",
  {
    platform: platformEnum.describe("Trading platform"),
    order_id: z.string().describe("Order ID to cancel"),
  },
  async (params) => {
    try {
      await trading.cancelOrder(params.platform as Platform, params.order_id);

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            message: "Order canceled successfully",
            platform: params.platform,
            order_id: params.order_id,
          }, null, 2),
        }],
      };
    } catch (error: any) {
      return {
        content: [{ type: "text", text: `Error: ${error.message || error}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  "cancel_all_orders",
  "Cancel all open orders, optionally for a specific market",
  {
    platform: platformEnum.describe("Trading platform"),
    market_id: z.string().optional().describe("Optional: Cancel only orders for this market"),
  },
  async (params) => {
    try {
      const count = await trading.cancelAllOrders(
        params.platform as Platform,
        params.market_id
      );

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            message: count >= 0 ? `Canceled ${count} orders` : "All orders canceled",
            platform: params.platform,
            market_id: params.market_id || "all markets",
          }, null, 2),
        }],
      };
    } catch (error: any) {
      return {
        content: [{ type: "text", text: `Error: ${error.message || error}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  "get_orders",
  "Get open or all orders for a platform",
  {
    platform: platformEnum.describe("Trading platform"),
    status: z.enum(["open", "filled", "canceled", "pending"]).optional().describe("Filter by order status"),
    market_id: z.string().optional().describe("Filter by market ID"),
  },
  async (params) => {
    try {
      const orders = await trading.getOrders(params.platform as Platform, {
        status: params.status as any,
        market_id: params.market_id,
      });

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            platform: params.platform,
            count: orders.length,
            orders,
          }, null, 2),
        }],
      };
    } catch (error: any) {
      return {
        content: [{ type: "text", text: `Error: ${error.message || error}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  "amend_order",
  "Modify an existing order's price or size (Kalshi only - Polymarket requires cancel and replace)",
  {
    platform: platformEnum.describe("Trading platform"),
    order_id: z.string().describe("Order ID to amend"),
    price: z.string().optional().describe("New price (optional)"),
    size: z.string().optional().describe("New size (optional)"),
  },
  async (params) => {
    try {
      const result = await trading.amendOrder({
        platform: params.platform as Platform,
        order_id: params.order_id,
        price: params.price ? parseFloat(params.price) : undefined,
        size: params.size ? parseFloat(params.size) : undefined,
      });

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            message: "Order amended successfully",
            order: result,
          }, null, 2),
        }],
      };
    } catch (error: any) {
      return {
        content: [{ type: "text", text: `Error: ${error.message || error}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  "get_balance",
  "Get account balance for a trading platform",
  {
    platform: platformEnum.describe("Trading platform"),
  },
  async (params) => {
    try {
      const balance = await trading.getBalance(params.platform as Platform);

      return {
        content: [{
          type: "text",
          text: JSON.stringify(balance, null, 2),
        }],
      };
    } catch (error: any) {
      return {
        content: [{ type: "text", text: `Error: ${error.message || error}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  "get_positions",
  "Get current positions for a trading platform",
  {
    platform: platformEnum.describe("Trading platform"),
    market_id: z.string().optional().describe("Filter by market ID"),
  },
  async (params) => {
    try {
      const positions = await trading.getPositions(
        params.platform as Platform,
        params.market_id
      );

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            platform: params.platform,
            count: positions.length,
            positions,
          }, null, 2),
        }],
      };
    } catch (error: any) {
      return {
        content: [{ type: "text", text: `Error: ${error.message || error}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  "get_fills",
  "Get trade fill history for a platform",
  {
    platform: platformEnum.describe("Trading platform"),
    limit: z.string().optional().describe("Number of fills to return"),
    cursor: z.string().optional().describe("Pagination cursor"),
  },
  async (params) => {
    try {
      const result = await trading.getFills(params.platform as Platform, {
        limit: params.limit ? parseInt(params.limit) : undefined,
        cursor: params.cursor,
      });

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            platform: params.platform,
            count: result.data.length,
            has_more: result.has_more,
            cursor: result.cursor,
            fills: result.data,
          }, null, 2),
        }],
      };
    } catch (error: any) {
      return {
        content: [{ type: "text", text: `Error: ${error.message || error}` }],
        isError: true,
      };
    }
  }
);

// ===================
// SERVER STARTUP
// ===================

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Polyrouter MCP server running");
}

main().catch(console.error);

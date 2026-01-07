import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

const baseURL = process.env.POLYROUTER_BASE_URL || "https://api.polyrouter.io";
const apiKey = process.env.POLYROUTER_API_KEY;

if (!apiKey) {
  console.error("Error: POLYROUTER_API_KEY environment variable not set");
  process.exit(1);
}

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
      "X-API-Key": apiKey,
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
  "polyrouter_health_check",
  "Check the health status of the Polyrouter API",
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
  "polyrouter_get_api_info",
  "Get information about the Polyrouter API and available endpoints",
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
  "polyrouter_list_markets",
  "List prediction markets from Polymarket, Kalshi, Limitless, and Manifold with filtering and pagination",
  {
    limit: z
      .string()
      .optional()
      .describe("Number of items to return (max 100)"),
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
      .describe("Search query - switches to search mode"),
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
  "polyrouter_get_market",
  "Get a specific market by ID with all details and current prices",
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
  "polyrouter_get_market_orderbook",
  "Get real-time orderbook (bids and asks) for a specific market",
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
  "polyrouter_list_events",
  "List events from prediction market platforms with filtering and pagination",
  {
    limit: z
      .string()
      .optional()
      .describe("Number of items to return (max 100)"),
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
    query: z.string().optional().describe("Search query"),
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
  "polyrouter_get_event",
  "Get a specific event by ID with all associated markets",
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
  "polyrouter_list_series",
  "List series from prediction market platforms with filtering and pagination",
  {
    limit: z
      .string()
      .optional()
      .describe("Number of items to return (max 100)"),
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
    query: z.string().optional().describe("Search query"),
    include_raw: z
      .enum(["true", "false"])
      .optional()
      .describe("Include raw platform data"),
    include_nested: z
      .enum(["true", "false"])
      .optional()
      .describe("Include nested data"),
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
  "polyrouter_get_series",
  "Get a specific series by ID with all associated events",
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
  "polyrouter_list_platforms",
  "Get all available prediction market platforms with health status and features",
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
  "polyrouter_search",
  "Search for markets across all platforms by keyword",
  {
    q: z.string().describe("Search query string (required)"),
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
  "polyrouter_get_trades",
  "Get historical trades for a specific market",
  {
    market_id: z.string().describe("Market ID (required)"),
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
  "polyrouter_get_historical_orderbook",
  "Get historical orderbook snapshots for a market within a time range (collected every 30 minutes)",
  {
    market_id: z.string().describe("Market ID (required)"),
    start_time: z
      .string()
      .describe("Start timestamp in Unix milliseconds (required)"),
    end_time: z.string().describe("End timestamp in Unix milliseconds (required)"),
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
  "polyrouter_list_games",
  "List upcoming and recent games from sports prediction markets",
  {
    league: z
      .enum(["nfl", "nba", "nhl", "mlb"])
      .describe("League (required: nfl, nba, nhl, or mlb)"),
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
  "polyrouter_get_game",
  "Get a specific game by ID with market data from all platforms",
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
  "polyrouter_list_awards",
  "List award markets (MVP, DPOY, OPOY, etc.) for a league",
  {
    league: z
      .enum(["nfl", "nba", "nhl", "mlb"])
      .describe("League (required)"),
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
  "polyrouter_get_award",
  "Get a specific award with live market data from all platforms",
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
  "polyrouter_list_futures",
  "List futures markets (Super Bowl, division winners, etc.) for a league",
  {
    league: z
      .enum(["nfl", "nba", "nhl", "mlb"])
      .describe("League (required)"),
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
  "polyrouter_get_future",
  "Get a specific future with live market data from all platforms",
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
  "polyrouter_get_league_info",
  "Get information about supported sports leagues including available endpoints and team counts",
  {
    league: z
      .enum(["nfl", "nba", "nhl", "mlb"])
      .optional()
      .describe("Specific league to query (optional, returns all if not specified)"),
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
  "polyrouter_get_profile",
  "Get user profile information and optionally trading metrics from Kalshi or Polymarket",
  {
    platform: z
      .enum(["kalshi", "polymarket"])
      .describe("Platform to query (required: kalshi or polymarket)"),
    user: z
      .string()
      .describe(
        "User identifier (required: nickname for Kalshi, wallet address for Polymarket)"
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
  "polyrouter_get_profile_trades",
  "Get trade history for a user from Kalshi or Polymarket",
  {
    platform: z
      .enum(["kalshi", "polymarket"])
      .describe("Platform to query (required)"),
    user: z
      .string()
      .describe(
        "User identifier (required: nickname for Kalshi, wallet address for Polymarket)"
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
  "polyrouter_get_price_history",
  "Get historical price data (OHLC candlesticks) for one or more markets",
  {
    market_ids: z
      .string()
      .describe(
        "Comma-separated list of market IDs (max 10, required, e.g., 524153,KXELONMARS-99)"
      ),
    start_ts: z
      .string()
      .describe("Start timestamp in Unix seconds (required)"),
    end_ts: z.string().describe("End timestamp in Unix seconds (required)"),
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
// SERVER STARTUP
// ===================

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Polyrouter MCP server running");
}

main().catch(console.error);

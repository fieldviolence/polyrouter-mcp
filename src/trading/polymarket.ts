// Polymarket trading client wrapper
import { ClobClient, Side as PolySide, OrderType as PolyOrderType } from "@polymarket/clob-client";
import { ethers } from "ethers";
import type {
  TradingClient,
  OrderParams,
  OrderResult,
  Order,
  OrderFilter,
  Balance,
  Position,
  Fill,
  PaginationParams,
  PaginatedResult,
  OrderPreview,
  Side,
  OrderStatus,
} from "./types.js";
import { TradingError, CredentialsNotConfiguredError } from "./types.js";
import { resolveOptionalBuilderConfig } from "./builderConfig.js";

const POLYMARKET_CLOB_URL = "https://clob.polymarket.com";
const POLYGON_CHAIN_ID = 137;

export class PolymarketClient implements TradingClient {
  private client: ClobClient | null = null;
  private privateKey: string | null = null;
  private funderAddress: string | null = null;
  private initialized = false;

  constructor() {
    this.privateKey = process.env.POLYMARKET_PRIVATE_KEY || null;
    this.funderAddress = process.env.POLYMARKET_FUNDER_ADDRESS || null;
  }

  isConfigured(): boolean {
    return !!this.privateKey;
  }

  private async ensureInitialized(): Promise<void> {
    if (!this.isConfigured()) {
      throw new CredentialsNotConfiguredError("polymarket");
    }

    if (this.initialized && this.client) {
      return;
    }

    try {
      const wallet = new ethers.Wallet(this.privateKey!);
      const builderConfig = await resolveOptionalBuilderConfig();

      if (builderConfig) {
        this.client = new ClobClient(
          POLYMARKET_CLOB_URL,
          POLYGON_CHAIN_ID,
          wallet as any, // Type assertion needed due to ethers v5/v6 differences
          undefined, // creds - will be derived
          0, // signatureType: 0 for EOA wallets
          this.funderAddress || undefined,
          undefined, // geoBlockToken
          undefined, // useServerTime
          builderConfig
        );
      } else {
        this.client = new ClobClient(
          POLYMARKET_CLOB_URL,
          POLYGON_CHAIN_ID,
          wallet as any, // Type assertion needed due to ethers v5/v6 differences
          undefined, // creds - will be derived
          0, // signatureType: 0 for EOA wallets
          this.funderAddress || undefined
        );
      }

      // Derive or create API key
      await this.client.createOrDeriveApiKey();
      this.initialized = true;
    } catch (error) {
      throw new TradingError(
        `Failed to initialize Polymarket client: ${error}`,
        "polymarket"
      );
    }
  }

  async previewOrder(
    params: OrderParams
  ): Promise<Omit<OrderPreview, "preview_id" | "expires_at" | "created_at" | "params">> {
    await this.ensureInitialized();

    // Get market info
    let marketTitle = params.market_id;
    try {
      const market = await this.client!.getMarket(params.market_id);
      marketTitle = (market as any)?.question || params.market_id;
    } catch {
      // Ignore errors fetching market title
    }

    // Get fee rate for accurate preview
    let feeRateBps = 0;
    try {
      feeRateBps = await this.client!.getFeeRateBps(params.market_id);
    } catch {
      // Use defaults
    }

    // Polymarket prices are in probability (0-1)
    const cost = params.price * params.size;
    const fees = (cost * feeRateBps) / 10000;

    return {
      platform: "polymarket",
      market_id: params.market_id,
      market_title: marketTitle,
      side: params.side,
      price: params.price,
      size: params.size,
      order_type: params.order_type,
      estimated_cost: cost,
      estimated_fees: fees,
      estimated_total: cost + fees,
    };
  }

  async placeOrder(params: OrderParams): Promise<OrderResult> {
    await this.ensureInitialized();

    try {
      // Get market config
      const tickSize = await this.client!.getTickSize(params.market_id);
      const negRisk = await this.client!.getNegRisk(params.market_id);

      const side = params.side === "buy" ? PolySide.BUY : PolySide.SELL;

      const response = await this.client!.createAndPostOrder({
        tokenID: params.market_id,
        price: params.price,
        side,
        size: params.size,
        tickSize,
        negRisk,
      } as any);

      const result = response as any;
      return {
        order_id: result.orderID || result.id || "unknown",
        platform: "polymarket",
        market_id: params.market_id,
        side: params.side,
        price: params.price,
        size: params.size,
        status: this.mapOrderStatus(result.status),
        filled_size: result.filledSize || 0,
        average_price: result.averagePrice,
      };
    } catch (error: any) {
      throw new TradingError(
        `Failed to place order: ${error.message || error}`,
        "polymarket"
      );
    }
  }

  async cancelOrder(orderId: string): Promise<void> {
    await this.ensureInitialized();

    try {
      await this.client!.cancelOrder({ orderID: orderId } as any);
    } catch (error: any) {
      throw new TradingError(
        `Failed to cancel order: ${error.message || error}`,
        "polymarket"
      );
    }
  }

  async cancelAllOrders(marketId?: string): Promise<number> {
    await this.ensureInitialized();

    try {
      if (marketId) {
        await this.client!.cancelMarketOrders({ market: marketId } as any);
        return -1; // Unknown count
      } else {
        await this.client!.cancelAll();
        return -1; // Unknown count for cancel all
      }
    } catch (error: any) {
      throw new TradingError(
        `Failed to cancel orders: ${error.message || error}`,
        "polymarket"
      );
    }
  }

  async getOrders(filter?: OrderFilter): Promise<Order[]> {
    await this.ensureInitialized();

    try {
      const response = await this.client!.getOpenOrders({
        market: filter?.market_id,
      } as any);

      const orders = Array.isArray(response) ? response : [];
      let mappedOrders = orders.map((order: any) => this.mapOrder(order));

      // Filter by status if specified
      if (filter?.status && filter.status !== "open") {
        // getOpenOrders only returns open orders, so filter out if status is different
        mappedOrders = [];
      }

      return mappedOrders;
    } catch (error: any) {
      throw new TradingError(
        `Failed to get orders: ${error.message || error}`,
        "polymarket"
      );
    }
  }

  async getBalance(): Promise<Balance> {
    await this.ensureInitialized();

    try {
      const response = await this.client!.getBalanceAllowance();
      const result = response as any;

      return {
        platform: "polymarket",
        available: parseFloat(result.balance || "0"),
        reserved: parseFloat(result.allowance || "0"),
        total:
          parseFloat(result.balance || "0") +
          parseFloat(result.allowance || "0"),
        currency: "USDC",
      };
    } catch (error: any) {
      throw new TradingError(
        `Failed to get balance: ${error.message || error}`,
        "polymarket"
      );
    }
  }

  async getPositions(marketId?: string): Promise<Position[]> {
    await this.ensureInitialized();

    // Polymarket doesn't have a direct positions endpoint
    // We need to derive positions from open orders and fills
    // For now, return empty array with a note
    // In production, you'd aggregate from trades

    try {
      // Get trades to calculate positions
      const trades = await this.getFills({ limit: 100 });
      const positionMap = new Map<string, Position>();

      for (const trade of trades.data) {
        if (marketId && trade.market_id !== marketId) continue;

        const existing = positionMap.get(trade.market_id);
        const sizeChange = trade.side === "buy" ? trade.size : -trade.size;

        if (existing) {
          const newSize = existing.size + sizeChange;
          if (Math.abs(newSize) < 0.0001) {
            positionMap.delete(trade.market_id);
          } else {
            existing.size = newSize;
            existing.side = newSize > 0 ? "buy" : "sell";
          }
        } else {
          positionMap.set(trade.market_id, {
            platform: "polymarket",
            market_id: trade.market_id,
            side: sizeChange > 0 ? "buy" : "sell",
            size: Math.abs(sizeChange),
            average_price: trade.price,
          });
        }
      }

      return Array.from(positionMap.values());
    } catch (error: any) {
      throw new TradingError(
        `Failed to get positions: ${error.message || error}`,
        "polymarket"
      );
    }
  }

  async getFills(params?: PaginationParams): Promise<PaginatedResult<Fill>> {
    await this.ensureInitialized();

    try {
      const response = await this.client!.getTrades({
        maker_address: undefined, // Get all trades for authenticated user
      } as any);

      const trades = Array.isArray(response) ? response : [];

      // Apply limit manually since the API might not support it directly
      const limitedTrades = params?.limit
        ? trades.slice(0, params.limit)
        : trades;

      return {
        data: limitedTrades.map((trade: any) => ({
          id: trade.id || trade.tradeId,
          platform: "polymarket" as const,
          market_id: trade.market || trade.assetId || trade.tokenId,
          order_id: trade.orderId || trade.orderID || "",
          side: trade.side?.toLowerCase() === "buy" ? ("buy" as Side) : ("sell" as Side),
          price: parseFloat(trade.price || "0"),
          size: parseFloat(trade.size || trade.amount || "0"),
          fee: parseFloat(trade.fee || "0"),
          timestamp: trade.timestamp || trade.createdAt || trade.matchTime,
        })),
        cursor: undefined,
        has_more: trades.length > (params?.limit || trades.length),
      };
    } catch (error: any) {
      throw new TradingError(
        `Failed to get fills: ${error.message || error}`,
        "polymarket"
      );
    }
  }

  private mapOrder(order: any): Order {
    return {
      id: order.id || order.orderID,
      platform: "polymarket",
      market_id: order.market || order.tokenID || order.assetId,
      side: order.side?.toLowerCase() === "buy" ? "buy" : "sell",
      price: parseFloat(order.price || "0"),
      size: parseFloat(order.originalSize || order.size || "0"),
      filled_size: parseFloat(order.filledSize || "0"),
      status: this.mapOrderStatus(order.status),
      created_at: order.createdAt || order.timestamp,
      order_type: order.orderType === "FOK" ? "market" : "limit",
    };
  }

  private mapOrderStatus(status: string): OrderStatus {
    switch (status?.toLowerCase()) {
      case "live":
      case "open":
      case "active":
        return "open";
      case "matched":
      case "filled":
        return "filled";
      case "cancelled":
      case "canceled":
        return "canceled";
      default:
        return "pending";
    }
  }
}

// Singleton instance
let polymarketClient: PolymarketClient | null = null;

export function getPolymarketClient(): PolymarketClient {
  if (!polymarketClient) {
    polymarketClient = new PolymarketClient();
  }
  return polymarketClient;
}

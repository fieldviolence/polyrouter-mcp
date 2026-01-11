// Kalshi trading client wrapper
import {
  Configuration,
  OrdersApi,
  PortfolioApi,
  MarketApi,
} from "kalshi-typescript";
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
  AmendOrderParams,
  OrderPreview,
  Side,
  OrderStatus,
} from "./types.js";
import { TradingError, CredentialsNotConfiguredError } from "./types.js";

const KALSHI_API_BASE = "https://api.elections.kalshi.com/trade-api/v2";

export class KalshiClient implements TradingClient {
  private ordersApi: OrdersApi | null = null;
  private portfolioApi: PortfolioApi | null = null;
  private marketApi: MarketApi | null = null;
  private apiKey: string | null = null;
  private privateKey: string | null = null;

  constructor() {
    this.apiKey = process.env.KALSHI_API_KEY || null;
    // Handle RSA key - convert literal \n to actual newlines
    const rawKey = process.env.KALSHI_API_SECRET || null;
    this.privateKey = rawKey ? rawKey.replace(/\\n/g, "\n") : null;

    if (this.apiKey && this.privateKey) {
      this.initializeApis();
    }
  }

  private initializeApis(): void {
    const config = new Configuration({
      basePath: KALSHI_API_BASE,
      apiKey: this.apiKey!,
      privateKeyPem: this.privateKey!,
    });

    this.ordersApi = new OrdersApi(config);
    this.portfolioApi = new PortfolioApi(config);
    this.marketApi = new MarketApi(config);
  }

  isConfigured(): boolean {
    return !!(this.apiKey && this.privateKey);
  }

  private ensureConfigured(): void {
    if (!this.isConfigured()) {
      throw new CredentialsNotConfiguredError("kalshi");
    }
  }

  async previewOrder(
    params: OrderParams
  ): Promise<Omit<OrderPreview, "preview_id" | "expires_at" | "created_at" | "params">> {
    this.ensureConfigured();

    // Get market info for the preview
    let marketTitle = params.market_id;
    try {
      const marketData = await this.marketApi!.getMarket(params.market_id);
      marketTitle = marketData.data?.market?.title || params.market_id;
    } catch {
      // Ignore errors fetching market title
    }

    // Kalshi prices are in cents (1-99 for probability markets)
    const priceInCents = Math.round(params.price * 100);
    const cost = priceInCents * params.size;
    const fees = Math.round(cost * 0.01); // Approximate 1% fee

    return {
      platform: "kalshi",
      market_id: params.market_id,
      market_title: marketTitle,
      side: params.side,
      price: params.price,
      size: params.size,
      order_type: params.order_type,
      estimated_cost: cost / 100, // Convert back to dollars
      estimated_fees: fees / 100,
      estimated_total: (cost + fees) / 100,
    };
  }

  async placeOrder(params: OrderParams): Promise<OrderResult> {
    this.ensureConfigured();

    try {
      const response = await this.ordersApi!.createOrder({
        ticker: params.market_id,
        action: params.side === "buy" ? "buy" : "sell",
        type: params.order_type === "market" ? "market" : "limit",
        side: "yes", // Kalshi uses yes/no, we default to yes
        count: params.size,
        ...(params.order_type === "limit" && {
          yes_price: Math.round(params.price * 100), // Convert to cents
        }),
      });

      const order = response.data?.order;
      return {
        order_id: order?.order_id || "unknown",
        platform: "kalshi",
        market_id: order?.ticker || params.market_id,
        side: order?.action === "buy" ? "buy" : "sell",
        price: ((order?.yes_price || order?.no_price || 0) / 100),
        size: order?.initial_count || order?.remaining_count || params.size,
        status: this.mapOrderStatus(order?.status),
        filled_size: order?.fill_count || 0,
      };
    } catch (error: any) {
      throw new TradingError(
        `Failed to place order: ${error.response?.data?.message || error.message || error}`,
        "kalshi"
      );
    }
  }

  async cancelOrder(orderId: string): Promise<void> {
    this.ensureConfigured();

    try {
      await this.ordersApi!.cancelOrder(orderId);
    } catch (error: any) {
      throw new TradingError(
        `Failed to cancel order: ${error.response?.data?.message || error.message || error}`,
        "kalshi"
      );
    }
  }

  async cancelAllOrders(marketId?: string): Promise<number> {
    this.ensureConfigured();

    try {
      // Get all open orders first
      const orders = await this.getOrders({ status: "open", market_id: marketId });

      if (orders.length === 0) {
        return 0;
      }

      // Cancel orders in batch
      const orderIds = orders.map((o) => o.id);
      await this.ordersApi!.batchCancelOrders({ ids: orderIds });

      return orderIds.length;
    } catch (error: any) {
      throw new TradingError(
        `Failed to cancel orders: ${error.response?.data?.message || error.message || error}`,
        "kalshi"
      );
    }
  }

  async getOrders(filter?: OrderFilter): Promise<Order[]> {
    this.ensureConfigured();

    try {
      const response = await this.ordersApi!.getOrders(
        filter?.market_id, // ticker
        undefined, // event_ticker
        undefined, // min_ts
        undefined, // max_ts
        filter?.status, // status
      );

      return (response.data?.orders || []).map((order: any) => this.mapOrder(order));
    } catch (error: any) {
      throw new TradingError(
        `Failed to get orders: ${error.response?.data?.message || error.message || error}`,
        "kalshi"
      );
    }
  }

  async amendOrder(params: AmendOrderParams): Promise<OrderResult> {
    this.ensureConfigured();

    try {
      const body: any = {};
      if (params.price !== undefined) {
        body.price = Math.round(params.price * 100);
      }
      if (params.size !== undefined) {
        body.count = params.size;
      }

      const response = await this.ordersApi!.amendOrder(params.order_id, body);
      const order = response.data?.order;

      return {
        order_id: order?.order_id || params.order_id,
        platform: "kalshi",
        market_id: order?.ticker || "",
        side: order?.action === "buy" ? "buy" : "sell",
        price: ((order?.yes_price || order?.no_price || 0) / 100),
        size: order?.initial_count || order?.remaining_count || 0,
        status: this.mapOrderStatus(order?.status),
        filled_size: order?.fill_count || 0,
      };
    } catch (error: any) {
      throw new TradingError(
        `Failed to amend order: ${error.response?.data?.message || error.message || error}`,
        "kalshi"
      );
    }
  }

  async getBalance(): Promise<Balance> {
    this.ensureConfigured();

    try {
      const response = await this.portfolioApi!.getBalance();
      const data = response.data;

      return {
        platform: "kalshi",
        available: (data?.balance || 0) / 100, // Kalshi returns cents
        reserved: (data?.portfolio_value || 0) / 100,
        total: ((data?.balance || 0) + (data?.portfolio_value || 0)) / 100,
        currency: "USD",
      };
    } catch (error: any) {
      throw new TradingError(
        `Failed to get balance: ${error.response?.data?.message || error.message || error}`,
        "kalshi"
      );
    }
  }

  async getPositions(marketId?: string): Promise<Position[]> {
    this.ensureConfigured();

    try {
      const response = await this.portfolioApi!.getPositions(
        marketId, // ticker
        undefined, // event_ticker
        undefined, // count_filter
        undefined, // settlement_status
        undefined, // cursor
        undefined, // limit
      );

      return (response.data?.market_positions || []).map((pos: any) => ({
        platform: "kalshi" as const,
        market_id: pos.ticker,
        market_title: pos.market_title,
        side: pos.position > 0 ? ("buy" as Side) : ("sell" as Side),
        size: Math.abs(pos.position),
        average_price: (pos.market_exposure || 0) / Math.abs(pos.position || 1) / 100,
        current_price: (pos.last_price || 0) / 100,
        unrealized_pnl: (pos.unrealized_pnl || 0) / 100,
      }));
    } catch (error: any) {
      throw new TradingError(
        `Failed to get positions: ${error.response?.data?.message || error.message || error}`,
        "kalshi"
      );
    }
  }

  async getFills(params?: PaginationParams): Promise<PaginatedResult<Fill>> {
    this.ensureConfigured();

    try {
      const response = await this.portfolioApi!.getFills(
        undefined, // ticker
        undefined, // order_id
        undefined, // min_ts
        undefined, // max_ts
        params?.limit, // limit
        params?.cursor, // cursor
      );

      return {
        data: (response.data?.fills || []).map((fill: any) => ({
          id: fill.trade_id,
          platform: "kalshi" as const,
          market_id: fill.ticker,
          order_id: fill.order_id,
          side: fill.action === "buy" ? ("buy" as Side) : ("sell" as Side),
          price: (fill.yes_price || fill.no_price || 0) / 100,
          size: fill.count,
          fee: (fill.fee || 0) / 100,
          timestamp: fill.created_time,
        })),
        cursor: response.data?.cursor,
        has_more: !!response.data?.cursor,
      };
    } catch (error: any) {
      throw new TradingError(
        `Failed to get fills: ${error.response?.data?.message || error.message || error}`,
        "kalshi"
      );
    }
  }

  private mapOrder(order: any): Order {
    return {
      id: order.order_id,
      platform: "kalshi",
      market_id: order.ticker,
      side: order.action === "buy" ? "buy" : "sell",
      price: (order.yes_price || order.no_price || 0) / 100,
      size: order.initial_count || order.remaining_count,
      filled_size: order.fill_count || 0,
      status: this.mapOrderStatus(order.status),
      created_at: order.created_time,
      order_type: order.type === "market" ? "market" : "limit",
    };
  }

  private mapOrderStatus(status: string): OrderStatus {
    switch (status?.toLowerCase()) {
      case "resting":
      case "pending":
        return "open";
      case "executed":
      case "filled":
        return "filled";
      case "canceled":
      case "cancelled":
        return "canceled";
      default:
        return "pending";
    }
  }
}

// Singleton instance
let kalshiClient: KalshiClient | null = null;

export function getKalshiClient(): KalshiClient {
  if (!kalshiClient) {
    kalshiClient = new KalshiClient();
  }
  return kalshiClient;
}

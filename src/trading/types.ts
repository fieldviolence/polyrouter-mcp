// Unified trading types for Kalshi and Polymarket

export type Platform = "kalshi" | "polymarket";
export type Side = "buy" | "sell";
export type OrderType = "limit" | "market";
export type OrderStatus = "open" | "filled" | "canceled" | "pending";

export interface OrderParams {
  platform: Platform;
  market_id: string;
  side: Side;
  price: number; // 0-1 for probability, or cents for Kalshi
  size: number; // Number of contracts
  order_type: OrderType;
}

export interface Order {
  id: string;
  platform: Platform;
  market_id: string;
  side: Side;
  price: number;
  size: number;
  filled_size: number;
  status: OrderStatus;
  created_at: string;
  order_type: OrderType;
}

export interface OrderPreview {
  preview_id: string;
  platform: Platform;
  market_id: string;
  market_title?: string;
  side: Side;
  price: number;
  size: number;
  order_type: OrderType;
  estimated_cost: number;
  estimated_fees: number;
  estimated_total: number;
  expires_at: number; // Unix timestamp
  created_at: number; // Unix timestamp
  params: OrderParams; // Original params for execution
}

export interface OrderResult {
  order_id: string;
  platform: Platform;
  market_id: string;
  side: Side;
  price: number;
  size: number;
  status: OrderStatus;
  filled_size: number;
  average_price?: number;
}

export interface Balance {
  platform: Platform;
  available: number;
  reserved: number;
  total: number;
  currency: string;
}

export interface Position {
  platform: Platform;
  market_id: string;
  market_title?: string;
  side: Side;
  size: number;
  average_price: number;
  current_price?: number;
  unrealized_pnl?: number;
}

export interface Fill {
  id: string;
  platform: Platform;
  market_id: string;
  order_id: string;
  side: Side;
  price: number;
  size: number;
  fee: number;
  timestamp: string;
}

export interface PaginationParams {
  limit?: number;
  cursor?: string;
}

export interface PaginatedResult<T> {
  data: T[];
  cursor?: string;
  has_more: boolean;
}

export interface OrderFilter {
  status?: OrderStatus;
  market_id?: string;
}

export interface AmendOrderParams {
  platform: Platform;
  order_id: string;
  price?: number;
  size?: number;
}

// Trading client interface that each platform implements
export interface TradingClient {
  // Check if credentials are configured
  isConfigured(): boolean;

  // Orders
  previewOrder(params: OrderParams): Promise<Omit<OrderPreview, "preview_id" | "expires_at" | "created_at" | "params">>;
  placeOrder(params: OrderParams): Promise<OrderResult>;
  cancelOrder(orderId: string): Promise<void>;
  cancelAllOrders(marketId?: string): Promise<number>; // Returns count of canceled orders
  getOrders(filter?: OrderFilter): Promise<Order[]>;
  amendOrder?(params: AmendOrderParams): Promise<OrderResult>; // Optional - Kalshi only

  // Portfolio
  getBalance(): Promise<Balance>;
  getPositions(marketId?: string): Promise<Position[]>;
  getFills(params?: PaginationParams): Promise<PaginatedResult<Fill>>;
}

// Error types
export class TradingError extends Error {
  constructor(
    message: string,
    public platform: Platform,
    public code?: string
  ) {
    super(`[${platform}] ${message}`);
    this.name = "TradingError";
  }
}

export class CredentialsNotConfiguredError extends TradingError {
  constructor(platform: Platform) {
    super(
      `Credentials not configured. Please set the required environment variables for ${platform}.`,
      platform,
      "CREDENTIALS_NOT_CONFIGURED"
    );
    this.name = "CredentialsNotConfiguredError";
  }
}

export class PreviewExpiredError extends Error {
  constructor(previewId: string) {
    super(`Order preview ${previewId} has expired. Please create a new preview.`);
    this.name = "PreviewExpiredError";
  }
}

export class PreviewNotFoundError extends Error {
  constructor(previewId: string) {
    super(`Order preview ${previewId} not found.`);
    this.name = "PreviewNotFoundError";
  }
}

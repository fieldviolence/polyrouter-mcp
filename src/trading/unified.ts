// Unified trading router with preview state management
import { randomUUID } from "crypto";
import type {
  Platform,
  TradingClient,
  OrderParams,
  OrderPreview,
  OrderResult,
  Order,
  OrderFilter,
  Balance,
  Position,
  Fill,
  PaginationParams,
  PaginatedResult,
  AmendOrderParams,
} from "./types.js";
import {
  TradingError,
  PreviewExpiredError,
  PreviewNotFoundError,
} from "./types.js";
import { getKalshiClient } from "./kalshi.js";
import { getPolymarketClient } from "./polymarket.js";

// Preview state management
const PREVIEW_TTL_MS = 60 * 1000; // 60 seconds
const previewStore = new Map<string, OrderPreview>();

// Cleanup expired previews periodically
setInterval(() => {
  const now = Date.now();
  for (const [id, preview] of previewStore.entries()) {
    if (preview.expires_at < now) {
      previewStore.delete(id);
    }
  }
}, 10000); // Cleanup every 10 seconds

// Get the appropriate client for a platform
export function getClient(platform: Platform): TradingClient {
  switch (platform) {
    case "kalshi":
      return getKalshiClient();
    case "polymarket":
      return getPolymarketClient();
    default:
      throw new TradingError(`Unknown platform: ${platform}`, platform);
  }
}

// Check if a platform's credentials are configured
export function isConfigured(platform: Platform): boolean {
  try {
    const client = getClient(platform);
    return client.isConfigured();
  } catch {
    return false;
  }
}

// Get configuration status for all platforms
export function getConfigurationStatus(): Record<Platform, boolean> {
  return {
    kalshi: isConfigured("kalshi"),
    polymarket: isConfigured("polymarket"),
  };
}

// Preview an order (Step 1 of two-step flow)
export async function previewOrder(params: OrderParams): Promise<OrderPreview> {
  const client = getClient(params.platform);

  // Get preview from the platform client
  const preview = await client.previewOrder(params);

  // Generate preview ID and expiration
  const previewId = randomUUID();
  const now = Date.now();
  const expiresAt = now + PREVIEW_TTL_MS;

  const fullPreview: OrderPreview = {
    ...preview,
    preview_id: previewId,
    expires_at: expiresAt,
    created_at: now,
    params, // Store original params for execution
  };

  // Store preview
  previewStore.set(previewId, fullPreview);

  return fullPreview;
}

// Confirm and execute a previewed order (Step 2 of two-step flow)
export async function confirmOrder(previewId: string): Promise<OrderResult> {
  const preview = previewStore.get(previewId);

  if (!preview) {
    throw new PreviewNotFoundError(previewId);
  }

  // Check if expired
  if (preview.expires_at < Date.now()) {
    previewStore.delete(previewId);
    throw new PreviewExpiredError(previewId);
  }

  // Execute the order
  const client = getClient(preview.platform);
  const result = await client.placeOrder(preview.params);

  // Remove the used preview
  previewStore.delete(previewId);

  return result;
}

// Cancel a specific order
export async function cancelOrder(
  platform: Platform,
  orderId: string
): Promise<void> {
  const client = getClient(platform);
  await client.cancelOrder(orderId);
}

// Cancel all orders
export async function cancelAllOrders(
  platform: Platform,
  marketId?: string
): Promise<number> {
  const client = getClient(platform);
  return client.cancelAllOrders(marketId);
}

// Get orders
export async function getOrders(
  platform: Platform,
  filter?: OrderFilter
): Promise<Order[]> {
  const client = getClient(platform);
  return client.getOrders(filter);
}

// Amend an order (Kalshi only)
export async function amendOrder(params: AmendOrderParams): Promise<OrderResult> {
  const client = getClient(params.platform);

  if (!client.amendOrder) {
    throw new TradingError(
      "Order amendment is not supported on this platform. Cancel and create a new order instead.",
      params.platform,
      "AMEND_NOT_SUPPORTED"
    );
  }

  return client.amendOrder(params);
}

// Get balance
export async function getBalance(platform: Platform): Promise<Balance> {
  const client = getClient(platform);
  return client.getBalance();
}

// Get positions
export async function getPositions(
  platform: Platform,
  marketId?: string
): Promise<Position[]> {
  const client = getClient(platform);
  return client.getPositions(marketId);
}

// Get fills (trade history)
export async function getFills(
  platform: Platform,
  params?: PaginationParams
): Promise<PaginatedResult<Fill>> {
  const client = getClient(platform);
  return client.getFills(params);
}

// Get a specific preview (for debugging/status)
export function getPreview(previewId: string): OrderPreview | null {
  const preview = previewStore.get(previewId);
  if (!preview) return null;

  // Check if expired
  if (preview.expires_at < Date.now()) {
    previewStore.delete(previewId);
    return null;
  }

  return preview;
}

// Get all active previews (for debugging)
export function getActivePreviews(): OrderPreview[] {
  const now = Date.now();
  const active: OrderPreview[] = [];

  for (const [id, preview] of previewStore.entries()) {
    if (preview.expires_at >= now) {
      active.push(preview);
    } else {
      previewStore.delete(id);
    }
  }

  return active;
}

import type { BuilderConfig } from "@polymarket/builder-signing-sdk";

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

export function validateBuilderSigningUrl(rawUrl: string): string {
  const url = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("POLYMARKET_BUILDER_SIGNING_URL must be a valid URL");
  }

  if (parsed.username || parsed.password) {
    throw new Error(
      "POLYMARKET_BUILDER_SIGNING_URL must not contain embedded credentials"
    );
  }

  const protocol = parsed.protocol.toLowerCase();
  const hostname = parsed.hostname.toLowerCase();
  if (!parsed.host || !hostname) {
    throw new Error("POLYMARKET_BUILDER_SIGNING_URL must include a valid host");
  }

  if (
    protocol === "https:" ||
    (protocol === "http:" && LOOPBACK_HOSTS.has(hostname))
  ) {
    return url;
  }

  throw new Error(
    "POLYMARKET_BUILDER_SIGNING_URL must use https:// (or http:// only for localhost/loopback)"
  );
}

export async function resolveOptionalBuilderConfig(
  env: Record<string, string | undefined> = process.env
): Promise<BuilderConfig | undefined> {
  const signingUrl = (
    env.POLYMARKET_BUILDER_SIGNING_URL ??
    env.POLY_BUILDER_SIGNING_URL ??
    env.POLY_BUILDER_REMOTE_URL ??
    ""
  ).trim();
  const signingToken = (
    env.POLYMARKET_BUILDER_SIGNING_TOKEN ??
    env.POLY_BUILDER_SIGNING_TOKEN ??
    env.POLY_BUILDER_REMOTE_TOKEN ??
    ""
  ).trim();
  const apiKey = (
    env.POLYMARKET_BUILDER_API_KEY ??
    env.POLY_BUILDER_API_KEY ??
    ""
  ).trim();
  const apiSecret = (
    env.POLYMARKET_BUILDER_API_SECRET ??
    env.POLY_BUILDER_API_SECRET ??
    ""
  ).trim();
  const apiPassphrase = (
    env.POLYMARKET_BUILDER_API_PASSPHRASE ??
    env.POLY_BUILDER_API_PASSPHRASE ??
    ""
  ).trim();

  if (!signingUrl && !signingToken && !apiKey && !apiSecret && !apiPassphrase) {
    return undefined;
  }

  if (signingUrl) {
    const validatedUrl = validateBuilderSigningUrl(signingUrl);
    const { BuilderConfig: PolymarketBuilderConfig } = await import(
      "@polymarket/builder-signing-sdk"
    );
    return new PolymarketBuilderConfig({
      remoteBuilderConfig: {
        url: validatedUrl,
        ...(signingToken ? { token: signingToken } : {}),
      },
    });
  }

  if (signingToken) {
    throw new Error(
      "POLYMARKET_BUILDER_SIGNING_TOKEN requires POLYMARKET_BUILDER_SIGNING_URL"
    );
  }

  if (!apiKey || !apiSecret || !apiPassphrase) {
    throw new Error(
      "Local Polymarket Builder credentials require POLYMARKET_BUILDER_API_KEY, POLYMARKET_BUILDER_API_SECRET, and POLYMARKET_BUILDER_API_PASSPHRASE"
    );
  }

  const { BuilderConfig: PolymarketBuilderConfig } = await import(
    "@polymarket/builder-signing-sdk"
  );
  return new PolymarketBuilderConfig({
    localBuilderCreds: {
      key: apiKey,
      secret: apiSecret,
      passphrase: apiPassphrase,
    },
  });
}

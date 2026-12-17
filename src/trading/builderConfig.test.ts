import { describe, it, expect } from "bun:test";
import { ClobClient } from "@polymarket/clob-client";
import { BuilderType } from "@polymarket/builder-signing-sdk";
import {
  resolveOptionalBuilderConfig,
  validateBuilderSigningUrl,
} from "./builderConfig.js";

const DUMMY_KEY =
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";

describe("resolveOptionalBuilderConfig", () => {
  it("returns undefined when all builder env vars are unset or blank", async () => {
    expect(await resolveOptionalBuilderConfig({})).toBeUndefined();
    expect(
      await resolveOptionalBuilderConfig({
        POLYMARKET_BUILDER_SIGNING_URL: "  ",
        POLYMARKET_BUILDER_SIGNING_TOKEN: "",
        POLYMARKET_BUILDER_API_KEY: "",
      })
    ).toBeUndefined();
  });

  it("constructs remote BuilderConfig for https and loopback http URLs", async () => {
    for (const validUrl of [
      "https://signer.example.test/sign",
      "http://127.0.0.1:8787/sign",
      "http://localhost:8787/sign",
      "http://[::1]:8787/sign",
    ]) {
      expect(validateBuilderSigningUrl(validUrl)).toBe(validUrl);
      const cfg = await resolveOptionalBuilderConfig({
        POLYMARKET_BUILDER_SIGNING_URL: `  ${validUrl}  `,
        POLYMARKET_BUILDER_SIGNING_TOKEN: "test-token",
      });
      expect(cfg).toBeDefined();
      expect(cfg?.isValid()).toBe(true);
      expect(cfg?.getBuilderType()).toBe(BuilderType.REMOTE);
      expect(cfg?.remoteBuilderConfig?.url).toBe(validUrl);
      expect(cfg?.remoteBuilderConfig?.token).toBe("test-token");
    }

    const noToken = await resolveOptionalBuilderConfig({
      POLYMARKET_BUILDER_SIGNING_URL: "https://signer.example.test/sign",
    });
    expect(noToken?.remoteBuilderConfig?.token).toBeUndefined();
  });

  it("rejects non-https non-loopback URLs, file schemes, and embedded credentials", async () => {
    for (const badUrl of [
      "http://example.com/sign",
      "file:///tmp/sign",
      "https://user:pass@signer.example.test/sign",
      "not-a-url",
    ]) {
      await expect(
        resolveOptionalBuilderConfig({
          POLYMARKET_BUILDER_SIGNING_URL: badUrl,
        })
      ).rejects.toThrow();
    }
  });

  it("constructs local BuilderConfig when all three local credentials are set", async () => {
    const cfg = await resolveOptionalBuilderConfig({
      POLYMARKET_BUILDER_API_KEY: "builder-key",
      POLYMARKET_BUILDER_API_SECRET: "c2VjcmV0",
      POLYMARKET_BUILDER_API_PASSPHRASE: "pass",
    });
    expect(cfg).toBeDefined();
    expect(cfg?.isValid()).toBe(true);
    expect(cfg?.getBuilderType()).toBe(BuilderType.LOCAL);
    expect(cfg?.localBuilderCreds?.key).toBe("builder-key");
  });

  it("rejects orphan token or incomplete local credentials", async () => {
    await expect(
      resolveOptionalBuilderConfig({
        POLYMARKET_BUILDER_SIGNING_TOKEN: "orphan-token",
      })
    ).rejects.toThrow(/POLYMARKET_BUILDER_SIGNING_URL/);

    await expect(
      resolveOptionalBuilderConfig({
        POLYMARKET_BUILDER_API_KEY: "only-key",
        POLYMARKET_BUILDER_API_SECRET: "only-secret",
      })
    ).rejects.toThrow(/POLYMARKET_BUILDER_API_PASSPHRASE/);
  });

  it("attaches cleanly at ClobClient arg #9 and defaults to disabled when omitted", async () => {
    const { Wallet } = await import("ethers");
    const signer = new Wallet(DUMMY_KEY);

    const plainClient = new ClobClient(
      "https://clob.polymarket.com",
      137,
      signer as any,
      undefined,
      0,
      undefined
    );
    expect(plainClient.builderConfig).toBeUndefined();
    expect(
      (plainClient as unknown as { canBuilderAuth(): boolean }).canBuilderAuth()
    ).toBe(false);

    const cfg = await resolveOptionalBuilderConfig({
      POLYMARKET_BUILDER_SIGNING_URL: "https://signer.example.test/sign",
    });
    const attributedClient = new ClobClient(
      "https://clob.polymarket.com",
      137,
      signer as any,
      undefined,
      0,
      undefined,
      undefined,
      undefined,
      cfg
    );
    expect(attributedClient.builderConfig).toBe(cfg);
    expect(attributedClient.builderConfig?.isValid()).toBe(true);
    expect(
      (
        attributedClient as unknown as { canBuilderAuth(): boolean }
      ).canBuilderAuth()
    ).toBe(true);
  });
});

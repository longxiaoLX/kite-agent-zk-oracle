import { describe, it, expect } from "vitest";
import { OracleFeedAggregator } from "../src/feed.js";

describe("OracleFeedAggregator", () => {
  it("computes weighted average oracle values accurately", () => {
    const agg = new OracleFeedAggregator();
    const feedId = "0xfeed000000000000000000000000000000000000000000000000000000000001";

    agg.submitFeed({
      feedId,
      provider: "node-a",
      value: 100n,
      weight: 1,
      timestamp: Date.now(),
    });

    agg.submitFeed({
      feedId,
      provider: "node-b",
      value: 200n,
      weight: 3,
      timestamp: Date.now(),
    });

    // (100 * 1 + 200 * 3) / 4 = 700 / 4 = 175
    expect(agg.getAggregatedValue(feedId)).toBe(175n);
  });

  it("rejects submissions with non-positive weight", () => {
    const agg = new OracleFeedAggregator();
    const feedId = "0xfeed000000000000000000000000000000000000000000000000000000000002";

    // Zero weight would otherwise contribute to the divisor without any value.
    expect(() =>
      agg.submitFeed({
        feedId,
        provider: "node-a",
        value: 100n,
        weight: 0,
        timestamp: Date.now(),
      }),
    ).toThrow();
  });

  it("rejects submissions with negative weight", () => {
    const agg = new OracleFeedAggregator();
    const feedId = "0xfeed000000000000000000000000000000000000000000000000000000000004";

    // Negative weights would skew the weighted average and must be rejected.
    expect(() =>
      agg.submitFeed({
        feedId,
        provider: "node-a",
        value: 100n,
        weight: -2,
        timestamp: Date.now(),
      }),
    ).toThrow();
  });

  it("throws when aggregating an unknown feed", () => {
    const agg = new OracleFeedAggregator();
    const feedId = "0xfeed000000000000000000000000000000000000000000000000000000000003";

    // Unknown feeds must fail loudly rather than returning a silent default.
    expect(() => agg.getAggregatedValue(feedId)).toThrow();
  });

  it("rejects submissions with an empty feed id", () => {
    const agg = new OracleFeedAggregator();

    // A blank feed id would otherwise create an unaddressable feed bucket.
    expect(() =>
      agg.submitFeed({
        feedId: "",
        provider: "node-a",
        value: 100n,
        weight: 1,
        timestamp: Date.now(),
      }),
    ).toThrow();
  });

  it("rejects submissions with an empty provider", () => {
    const agg = new OracleFeedAggregator();
    const feedId = "0xfeed000000000000000000000000000000000000000000000000000000000005";

    // A blank provider would create an unaddressable contributor entry.
    expect(() =>
      agg.submitFeed({
        feedId,
        provider: "",
        value: 100n,
        weight: 1,
        timestamp: Date.now(),
      }),
    ).toThrow();
  });
});

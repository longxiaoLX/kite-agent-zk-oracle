import { type Hex } from "viem";

/**
 * A single oracle price/value report submitted for a feed.
 *
 * @property feedId - Feed identifier; keys are compared case-insensitively.
 * @property provider - Identifier of the oracle provider that submitted the report.
 * @property value - Reported value, represented as a bigint to avoid precision loss.
 * @property weight - Relative weight used when aggregating reports for the feed.
 * @property timestamp - Unix timestamp (in seconds) associated with the report.
 */
export interface FeedEntry {
  feedId: Hex;
  provider: string;
  value: bigint;
  weight: number;
  timestamp: number;
}

/**
 * Collects oracle feed reports and computes a weighted average per feed.
 *
 * Feed IDs are normalized to lowercase, so `0xABC...` and `0xabc...` refer to
 * the same feed. Submitted entries are shallow-copied before storage, so later
 * mutations to the caller's object do not affect the aggregator.
 */
export class OracleFeedAggregator {
  private feeds: Map<string, FeedEntry[]> = new Map();

  /**
   * Adds a report to the specified feed.
   *
   * @param entry - Report to store. The entry is copied before being appended.
   */
  public submitFeed(entry: FeedEntry): void {
    const key = entry.feedId.toLowerCase();
    const list = this.feeds.get(key) ?? [];
    list.push({ ...entry });
    this.feeds.set(key, list);
  }

  /**
   * Computes the weighted average of all reports currently stored for a feed.
   *
   * The result is `sum(value * weight) / sum(weight)` using bigint integer
   * division, so any fractional remainder is truncated toward zero. A feed with
   * no reports, or whose total weight is zero, throws an error.
   *
   * @param feedId - Feed identifier to aggregate; matched case-insensitively.
   * @returns The weighted average value for the feed.
   * @throws Error if no reports are registered for the feed or total weight is zero.
   */
  public getAggregatedValue(feedId: Hex): bigint {
    const key = feedId.toLowerCase();
    const list = this.feeds.get(key) ?? [];
    if (list.length === 0) {
      throw new Error(`No oracle feeds registered for ${feedId}`);
    }

    let totalWeight = 0;
    let weightedSum = 0n;

    for (const item of list) {
      totalWeight += item.weight;
      weightedSum += item.value * BigInt(item.weight);
    }

    return weightedSum / BigInt(totalWeight);
  }

  /**
   * Removes all stored reports for a feed.
   *
   * @param feedId - Feed identifier to clear; matched case-insensitively.
   */
  public clearFeed(feedId: Hex): void {
    this.feeds.delete(feedId.toLowerCase());
  }
}

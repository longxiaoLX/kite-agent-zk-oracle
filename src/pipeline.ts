import { KiteZKOracleEngine } from "./oracle.js";
import { AgentOracleProof } from "./types.js";
import { type Hex } from "viem";

/**
 * Request payload for {@link BatchOraclePipeline.processBatch}.
 */
export interface BatchOracleRequest {
  /** Proofs to verify, processed in the order provided. */
  proofs: AgentOracleProof[];
  /**
   * When `true`, proofs for the same feed must have strictly increasing
   * `computationEpoch` values within the batch. A proof whose epoch is less
   * than or equal to the last accepted epoch for its feed is rejected before
   * cryptographic verification.
   */
  strictEpochOrdering?: boolean;
  /**
   * When `true`, processing stops immediately after the first rejection
   * (ordering violation or failed verification). Remaining proofs are ignored.
   */
  stopOnFirstRejection?: boolean;
}

/**
 * Aggregated outcome of a batch verification run.
 */
export interface BatchOracleSummary {
  /** Number of proofs visited, including rejected and unprocessed-after-stop entries. */
  totalProcessed: number;
  /** Number of proofs accepted and anchored. */
  acceptedCount: number;
  /** Number of proofs rejected due to ordering violations or failed verification. */
  rejectedCount: number;
  /** Attestation digests of accepted proofs, in acceptance order. */
  anchoredDigests: Hex[];
  /** Per-proof rejection details, in rejection order. */
  rejections: Array<{
    feedId: Hex;
    epoch: bigint;
    reason: string;
  }>;
}

/**
 * Orchestrates verification of multiple {@link AgentOracleProof} entries against
 * a {@link KiteZKOracleEngine}, applying optional per-feed epoch ordering and
 * collecting anchored digests plus rejection reasons.
 */
export class BatchOraclePipeline {
  constructor(private readonly engine: KiteZKOracleEngine) {}

  /**
   * Verify each proof in `request.proofs` sequentially.
   *
   * Epoch ordering is tracked per feed (case-insensitive `feedId`) using only
   * accepted proofs, so a rejected proof does not advance the feed's last seen
   * epoch. When `stopOnFirstRejection` is set, the loop exits on the first
   * rejection and the returned summary reflects only the proofs processed so far.
   *
   * @param request Batch of proofs and processing options.
   * @returns Counts, anchored digests, and rejection details for the batch.
   */
  public async processBatch(request: BatchOracleRequest): Promise<BatchOracleSummary> {
    const summary: BatchOracleSummary = {
      totalProcessed: 0,
      acceptedCount: 0,
      rejectedCount: 0,
      anchoredDigests: [],
      rejections: [],
    };

    const batchSeenEpochs = new Map<string, bigint>();

    for (const proof of request.proofs) {
      summary.totalProcessed++;

      if (request.strictEpochOrdering) {
        const lastSeen = batchSeenEpochs.get(proof.feedId.toLowerCase());
        if (lastSeen !== undefined && proof.computationEpoch <= lastSeen) {
          summary.rejectedCount++;
          summary.rejections.push({
            feedId: proof.feedId,
            epoch: proof.computationEpoch,
            reason: `Strict ordering violation: epoch ${proof.computationEpoch} <= ${lastSeen}`,
          });
          if (request.stopOnFirstRejection) break;
          continue;
        }
      }

      const res = await this.engine.verifyOracleProof(proof);
      if (res.valid) {
        summary.acceptedCount++;
        summary.anchoredDigests.push(res.attestationDigest);
        batchSeenEpochs.set(proof.feedId.toLowerCase(), proof.computationEpoch);
      } else {
        summary.rejectedCount++;
        summary.rejections.push({
          feedId: res.feedId,
          epoch: res.epoch,
          reason: res.rejectionReason ?? "Unknown validation failure",
        });
        if (request.stopOnFirstRejection) break;
      }
    }

    return summary;
  }
}

# ZK Inference Circuit Constraints

## Public Inputs
1. `feedId` (bytes32)
2. `dataHash` (bytes32)
3. `value` (uint256)
4. `computationEpoch` (uint64)

## Private Witnesses
1. `modelWeightsRoot` (bytes32)
2. `inferenceWitness` (uint256[32])

## Input Validation

Implementations MUST enforce the following boundary checks on public inputs
before proof generation or verification, rejecting any input that violates them:

- `feedId`: MUST be non-zero (`feedId != 0x0`). A zero `feedId` indicates an
  uninitialized or malformed feed reference and MUST be rejected.
- `dataHash`: MUST be non-zero (`dataHash != 0x0`). An empty data hash would
  allow proofs over absent payloads and MUST be rejected.
- `value`: MUST be within the circuit's supported range. Values outside the
  declared range MUST be rejected rather than truncated or wrapped.
- `computationEpoch`: MUST be strictly greater than zero. An epoch of `0`
  denotes an unset epoch and MUST be rejected.

Private witnesses are not subject to range constraints; their integrity is
enforced through `modelWeightsRoot` commitment checks and the inference
witness relation described above.

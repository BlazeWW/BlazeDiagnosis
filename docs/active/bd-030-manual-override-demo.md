# BD-030 Manual Override Demo

## Scenario

External provider data returns a low-confidence or unknown fitment result.

## Decision

The user may perform a manual override after reviewing supplier documentation or other trusted evidence.

## Required Audit Information

- Actor
- Reason
- Timestamp
- Original Confidence

## Example

Fitment Result

- Vehicle: Toyota Corolla 2022
- Confidence: low

Manual Override

- Actor: Station Manager
- Reason: Supplier catalogue confirms compatibility.
- Timestamp: 2026-11-16T12:00:00Z

## Expected Behaviour

- Original confidence remains visible.
- Override action is auditable.
- Override does not modify provider-supplied fitment evidence.
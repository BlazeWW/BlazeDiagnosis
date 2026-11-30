# BD-030 Fitment Decision Table

## Purpose

Vehicle fitment matches should not be presented as certain when provider data is incomplete or weak.

| Confidence | Meaning | Action |
|------------|----------|--------|
| high | Verified fitment match | Compatible |
| medium | Likely fitment match | Review recommended |
| low | Weak fitment evidence | Do not automatically approve |
| unknown | No reliable fitment data available | Manual verification required |

## Override Guidance

A fitment override may only be performed by an authorized user.

Override records should include:

- Actor
- Reason
- Timestamp

Overrides should remain auditable and should not replace the original provider confidence.
# BD-030 Fitment Decision Table

## Purpose

Vehicle fitment matches must not be presented as certain when provider data is incomplete or weak.

| Confidence | Meaning | Result |
|------------|----------|--------|
| high | Exact make, model and year match | Compatible |
| medium | Make and model match, year uncertain | Review recommended |
| low | Partial vehicle match | Manual verification required |
| unknown | No reliable fitment evidence | Not compatible |

## Decision Rules

| Make Match | Model Match | Year Match | Confidence |
|------------|-------------|------------|------------|
| Yes | Yes | Yes | High |
| Yes | Yes | No | Medium |
| Yes | No | No | Low |
| No | No | No | Unknown |
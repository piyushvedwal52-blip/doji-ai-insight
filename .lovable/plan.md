# Add real Tavily images safely

## Implementation
- Extend the existing Tavily request with `include_images: true` and usage metadata, without adding searches or changing retries, queueing, or failover.
- Normalize only image URLs returned by Tavily and associate result-level images with their source story when available.
- Carry optional image URLs through Daily Brief persistence and Deep Research session history.
- Add a reusable fail-safe image that disappears on missing, invalid, slow, or failed loads without affecting surrounding content.
- Add Daily Brief thumbnails and the official Google “G” research link using the currently displayed localized headline.
- Add optional source thumbnails and one optional topic image above Research Overview in Website Mode results only.
- Log Tavily-reported usage when available, plus the unchanged basic-search baseline, without exposing credentials or raw provider errors.

## Verification
- Confirm one Daily Brief category makes one Tavily request and cards remain clean with valid, missing, and broken images.
- Confirm English and Hindi Google links open the correctly encoded AI Mode query.
- Confirm Website Mode ON can show optional source/topic images and tolerates missing images.
- Confirm Website Mode OFF makes zero Tavily calls and renders zero web images.
- Check existing loading, no-news, failed-category, and research error states remain unchanged; verify desktop and mobile layouts and current build status.

## Technical notes
- Optional image fields preserve compatibility with already-saved briefs and research sessions.
- No schema migration or additional provider is required because image URLs live inside existing JSON payloads.

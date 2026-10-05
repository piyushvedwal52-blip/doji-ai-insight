# Mobile bottom navigation

## Implementation
- Add a mobile-only bottom navigation to the shared DOJI shell using the existing navigation list and route-aware active styling.
- Reserve matching space beneath mobile page content, including notched-phone safe-area padding, while leaving desktop spacing unchanged.
- Keep the desktop sidebar, top bar, hamburger, and slide-out navigation untouched.

## Verification
- Check all five links, destinations, and active states at a narrow viewport.
- Inspect long Daily Brief and Deep Research pages for bottom-content clearance.
- Compare desktop shell geometry and confirm the latest build is healthy.

## Technical details
- Use TanStack `Link`, existing semantic color/shadow tokens, and `lg:hidden` / `lg:pb-0` responsive utilities.
- No new routes, data behavior, or dependencies.

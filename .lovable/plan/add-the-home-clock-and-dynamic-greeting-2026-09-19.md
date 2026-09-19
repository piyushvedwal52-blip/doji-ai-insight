# Add the home clock and dynamic greeting

## Changes
- Add one shared `Date` state and one one-second interval to the existing home page.
- Derive both the 24-hour `HH:MM:SS` clock and the Morning/Afternoon/Evening/Night greeting from that same state.
- Place the clock in the empty top-right area of the existing home banner without changing any other layout or styling.
- Clear the interval when the page unmounts.

## Verification
- Confirm the clock updates every second and the greeting follows the requested local-time ranges.
- Confirm the rest of the dashboard remains unchanged on mobile and desktop.

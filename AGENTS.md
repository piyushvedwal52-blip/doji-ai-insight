<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep remote editorial images optional and failure-isolated through the shared safe image renderer, because media must never block or break content flows. Its slow-load guard may only drop an image that never finished loading — an image that already rendered must stay visible, so cancel the guard as soon as the load succeeds.
- Daily Brief saves use the existing owner-scoped Brain server functions and an owner/link unique index; shared saved-link queries are invalidated after Brain deletion so cards cannot retain stale saved state.
- The shared Tavily adapter accepts optional domain allowlists so category-specific source restrictions remain isolated to their search calls.
- Brain active reads exclude deleted_at; permanent deletion is owner-scoped and limited to Trash or explicitly dismissed suggestions, with database DELETE/TRUNCATE guards as defense in depth.
- Brain backup exports paginate all owner rows, including Trash; key previews return counts only, and owner switching happens only after explicit confirmation using the shared localStorage key.
- The entire app uses one client-only root beforeLoad account gate; /auth renders without DojiShell, and server functions retain their own verified-token checks. This preserves existing route paths and avoids SSR gates reading browser-only sessions.

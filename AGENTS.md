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

## Architecture rules
- Marketplace state changes (propose order, farmer accept/decline, quotes, confirm, shipment status) go through SECURITY DEFINER Postgres RPCs, never direct table updates — keeps role checks in the database.
- Roles live in `public.user_roles` (one per user, set once via `complete_onboarding`); route sections `/farmer`, `/buyer`, `/transport` guard by role in their layout `beforeLoad`.
- All devices share data through Lovable Cloud; `useLiveMarketplace` (realtime) invalidates queries so other sessions update live.

-- Prevent members from forging review fields or reading internal review notes.
revoke all on table public.data_principal_requests from public, anon, authenticated;

grant select (id, user_id, request_type, details, status, created_at, updated_at)
  on public.data_principal_requests to authenticated;

grant insert (user_id, request_type, details)
  on public.data_principal_requests to authenticated;

import { handle, json } from '../../../_lib/http.js';
import { loadPublicExhibition, submitAccess } from '../../../_lib/exhibitions.js';

// GET /api/x/:slug/staff - may the person looking at the submission form use it as staff? (owner, 2026-12-05)
// Signed-in admins and managers of the exhibition may always send works (for invited artists), even when the call is
// closed, and they see the invited groups. Never cached; answers { staff: false } for everyone else.
export const onRequestGet = handle(async ({ request, env, params }) => {
  const ex = await loadPublicExhibition(env.DB, params.slug);
  const win = await submitAccess(env.DB, request, ex);
  return json({ ok: true, staff: win.staff, open: win.open, reason: win.reason });
});

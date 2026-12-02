import { supabase } from './supabase'

// SET-05: permanently delete the signed-in user's account.
//
// Why not just delete it from the browser? Deleting a login needs Supabase's service-role key,
// which can do ANYTHING to the database, so it must never be in the browser. Instead we call our
// `delete-account` Edge Function (supabase/functions/delete-account/), which runs on Supabase's
// servers and holds that key.
//
// We send no user id. supabase-js automatically attaches the user's login token (JWT) to the
// request, and the function deletes whoever that token belongs to. So nobody can ask it to
// delete someone else's account.
//
// `password` is the user's CURRENT password. The function checks it on the server before
// deleting anything (re-authentication), so someone who finds a laptop left signed in can't
// delete the account. A wrong password comes back as { error: { message: 'Password is incorrect.' } }.
//
// Returns { error: null } on success, or { error: { message } } if something went wrong.
// On success it also signs out on this device, so the app forgets the deleted user.
export async function deleteAccount(password) {
  const { error } = await supabase.functions.invoke('delete-account', {
    method: 'POST',
    // supabase-js turns this object into JSON. Only the password goes in it.
    body: { password },
  })

  if (error) {
    return { error: { message: await readFunctionError(error) } }
  }

  // The account is gone on the server, so its session is already dead there.
  // scope: 'local' still calls the server (POST /logout?scope=local) to end THIS session only.
  // Because the user no longer exists, the server answers 401/403/404; supabase-js ignores
  // those errors and always clears the saved session in this browser, which is what we want.
  await supabase.auth.signOut({ scope: 'local' })
  return { error: null }
}

// When the function answers with an error status (401, 500, ...), supabase-js puts the raw
// response in `error.context`. Our function always replies with JSON like { error: "..." },
// so we show that friendlier message when we can, and fall back to supabase-js's own message.
async function readFunctionError(error) {
  try {
    const body = await error.context.json()
    if (typeof body?.error === 'string') return body.error
  } catch {
    // No response body (for example, the network was down). Use the default message below.
  }
  return error.message
}

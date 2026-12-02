// SET-05: the delete-account Edge Function. It runs on Supabase's servers (Deno), not in the browser.
// The browser calls it from src/lib/deleteAccount.js. All the logic is in handler.ts; this file
// only creates the two real Supabase clients and starts the server.
//
// Deploy:  supabase functions deploy delete-account     (see README.md in this folder)
import { createClient } from 'npm:@supabase/supabase-js@2'
import { handleRequest } from './handler.ts'

// Supabase fills these in automatically for every Edge Function. Nothing is hardcoded here,
// and the service-role key never leaves Supabase's servers.
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
  // Only the variable NAMES are logged, never their values.
  throw new Error('delete-account: SUPABASE_URL, SUPABASE_ANON_KEY, or SUPABASE_SERVICE_ROLE_KEY is missing')
}

// Server-side clients shouldn't try to save or refresh a session.
const serverAuth = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }

// The admin client uses the service-role key, which skips every RLS rule. handler.ts only uses
// it after checking the caller's token, and only on the caller's own files and account.
const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: serverAuth })

Deno.serve((req) =>
  handleRequest(req, {
    admin,
    // A client that acts as the caller: the public anon key plus the caller's own token.
    createUserClient: (authHeader) =>
      createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        global: { headers: { Authorization: authHeader } },
        auth: serverAuth,
      }),
  })
)

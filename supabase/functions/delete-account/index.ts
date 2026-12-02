// SET-05: the delete-account Edge Function. It runs on Supabase's servers (Deno), not in the browser.
// The browser calls it from src/lib/deleteAccount.js. All the logic is in handler.ts; this file
// only creates the real Supabase clients, the password checker, and starts the server.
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

    // Re-authentication: is this the user's current password?
    // We sign in on a FRESH, throwaway client (persistSession: false), so the caller's own
    // session is never touched and nothing is saved anywhere. The password is never logged.
    verifyPassword: async (email, password) => {
      const checker = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: serverAuth })
      const { error } = await checker.auth.signInWithPassword({ email, password })
      if (error) {
        // Wrong password: tell handler.ts "false". Anything else (rate limit, Auth down) is
        // thrown, so handler.ts answers 500 instead of wrongly saying the password is wrong.
        if (error.code === 'invalid_credentials') return false
        throw new Error(`signInWithPassword: ${error.message}`)
      }
      // Signing in made a new session we don't need. scope: 'local' ends only THAT session
      // (not the user's other devices). If this fails, the session just expires on its own.
      await checker.auth.signOut({ scope: 'local' }).catch(() => {})
      return true
    },
  })
)

// SET-05: the logic of the delete-account Edge Function.
//
// This file has NO imports on purpose. The real Supabase clients are created in index.ts and
// passed in as `deps`, so delete_test.ts can pass in fakes instead and test every step without
// a real database.
//
// Order of steps (each one only runs if the one before it worked):
//   1. Only POST is allowed (OPTIONS is answered for the browser's CORS check).
//   2. Find out WHO is calling, from their login token (JWT). Never from the request body.
//   2b. Re-authentication: the body must hold the user's CURRENT password, and we check it on
//      the server. A stolen or left-open session alone is not enough to delete an account.
//      The body is used ONLY for the password; the user id and email still come from the token.
//   3. Delete that user's files in the `avatars` and `listing-photos` storage buckets.
//      Files live in a folder named after the user id, e.g. listing-photos/<uid>/desk.jpg.
//      We LIST the files in every bucket first and only then start deleting, so if listing fails
//      (or hits a safety cap) nothing at all has been deleted yet.
//   4. Delete the user from Supabase Auth. Their `profiles` row and all their `listings` rows
//      are removed by the database itself, because both tables use `on delete cascade`
//      (see supabase/migrations/20261031021300_listings.sql and 20261031140700_profiles.sql).
//
// Storage goes BEFORE the user, because Supabase refuses to delete a user who still owns
// Storage files. If any step fails we stop and return 500, and the user can simply try again:
// every step is safe to repeat.

export const BUCKETS = ['avatars', 'listing-photos']
const PAGE_SIZE = 100

// Safety caps for listing a user's files. Our app only makes flat folders (<uid>/photo.jpg) with a
// few dozen files, so hitting either cap means something is very wrong. Then we stop, delete
// NOTHING, and return 500, instead of looping for a very long time on Supabase's servers.
export const MAX_DEPTH = 5 // how many sub-folders deep we'll look inside <uid>/
export const MAX_FILES = 5000 // how many files in total (across both buckets) we'll delete

// CORS: which websites a browser lets read this function's answers. Only our own sites:
// production (huskyexchange.org and huskyexchange.vercel.app), Vercel preview deploys of
// this project, and local dev. www.huskyexchange.org only redirects, so it isn't listed. For any other site the
// Allow-Origin header is left off, so the browser blocks that page from reading the reply.
// (The login token travels in the Authorization header, not a cookie, so another site can't
// use it on the user's behalf anyway; this just narrows who can call us from a browser.)
export const corsHeaders = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const ALLOWED_ORIGINS = [
  /^https:\/\/huskyexchange\.vercel\.app$/, // production
  /^https:\/\/huskyexchange\.org$/, // production, custom domain (OPS-07)
  /^https:\/\/huskyexchange-[a-z0-9]+-f26-group\.vercel\.app$/, // PR preview deploys
  /^http:\/\/localhost:(5173|5174)$/, // npm run dev
]

export function isAllowedOrigin(origin: string | null): boolean {
  return origin !== null && ALLOWED_ORIGINS.some((pattern) => pattern.test(origin))
}

// Adds the CORS headers to every answer on its way out (preflight, errors, and success).
function withCors(req: Request, res: Response): Response {
  const origin = req.headers.get('Origin')
  const headers = new Headers(res.headers)
  for (const [name, value] of Object.entries(corsHeaders)) headers.set(name, value)
  if (isAllowedOrigin(origin)) headers.set('Access-Control-Allow-Origin', origin as string)
  headers.set('Vary', 'Origin')
  return new Response(res.body, { status: res.status, headers })
}

// Supabase user ids are UUIDs. We check the shape before using one as a folder name, so a
// strange value can never turn into a path like "" (the whole bucket) or "../".
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// ---------- The small slices of the Supabase clients that we use ----------
// (Plain TypeScript types, so the fakes in the test only need these methods.)

type Result<T> = Promise<{ data: T | null; error: { message: string } | null }>
type StorageItem = { name: string; id: string | null }

export type BucketApi = {
  list(folder: string, options: { limit: number; offset: number }): Result<StorageItem[]>
  remove(paths: string[]): Result<unknown>
}

export type AdminClient = {
  storage: { from(bucket: string): BucketApi }
  auth: { admin: { deleteUser(id: string): Result<unknown> } }
}

export type UserClient = {
  auth: { getUser(jwt: string): Result<{ user: { id: string; email?: string } | null }> }
}

export type Deps = {
  // Makes a client that acts AS the caller (anon key + their Authorization header).
  createUserClient(authHeader: string): UserClient
  // Checks a password for an email. Resolves true if it's right, false if it's wrong, and
  // throws if it couldn't check at all (for example, Supabase Auth is down). index.ts does this
  // with a brand-new throwaway client, so it never touches the caller's own session.
  verifyPassword(email: string, password: string): Promise<boolean>
  // A client with the service-role key. It can do anything, so it is only used after we know
  // exactly who the caller is, and only on that caller's own data.
  admin: AdminClient
}

// ---------- The request handler ----------

export async function handleRequest(req: Request, deps: Deps): Promise<Response> {
  return withCors(req, await handle(req, deps))
}

async function handle(req: Request, deps: Deps): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response('ok')
  }
  if (req.method !== 'POST') {
    return json(405, { error: 'Method not allowed. Use POST.' }, { Allow: 'POST, OPTIONS' })
  }

  // Step 2: who is calling? The header looks like "Bearer eyJhbGciOi...".
  const authHeader = req.headers.get('Authorization') ?? ''
  const jwt = authHeader.match(/^Bearer\s+(\S+)$/i)?.[1]
  if (!jwt) {
    return json(401, { error: 'You need to be signed in to delete your account.' })
  }

  let userId: string
  let email: string
  try {
    // getUser asks Supabase Auth to check the token. A fake, expired, or signed-out token fails here.
    const { data, error } = await deps.createUserClient(authHeader).auth.getUser(jwt)
    const id = data?.user?.id
    const tokenEmail = data?.user?.email
    if (error || !id || !UUID.test(id) || !tokenEmail) {
      return json(401, { error: 'Your session is invalid or expired. Please sign in again.' })
    }
    userId = id
    email = tokenEmail
  } catch (err) {
    logError('checking the login token', err)
    return serverError()
  }

  // Step 2b: re-authentication. We read ONLY `password` from the body. Even if the body also
  // says { userId: "someone-else" } or { email: "..." }, we ignore it: the account we check and
  // delete is always the one from the token above.
  const password = await readPassword(req)
  if (password === null) {
    return json(400, { error: 'Please enter your current password.' })
  }

  try {
    const correct = await deps.verifyPassword(email, password)
    if (!correct) {
      // Nothing has been deleted yet, so the user can simply try again.
      return json(403, { error: 'Password is incorrect.' })
    }
  } catch (err) {
    // logError only logs err.message, never the password itself.
    logError('checking the password', err)
    return serverError()
  }

  try {
    await deleteAccountData(deps.admin, userId)
  } catch (err) {
    logError(`deleting user ${userId}`, err)
    return serverError()
  }

  return json(200, { deleted: true })
}

// Steps 3 and 4. Exported so it could be reused, but always called with the id from the token.
export async function deleteAccountData(admin: AdminClient, userId: string): Promise<void> {
  if (!UUID.test(userId)) throw new Error('refusing to delete: user id is not a UUID')

  // First pass: list every file in every bucket. Nothing is deleted yet.
  // `counter` is shared, so MAX_FILES counts the files in all buckets together.
  const counter = { files: 0 }
  const toDelete: Array<{ bucket: string; paths: string[] }> = []
  for (const bucket of BUCKETS) {
    const paths = await listAllFiles(admin.storage.from(bucket), userId, 0, counter)

    // Extra safety: every path must be inside this user's own folder.
    const outside = paths.filter((path) => !path.startsWith(`${userId}/`))
    if (outside.length > 0) throw new Error(`refusing to delete files outside ${bucket}/${userId}/`)

    toDelete.push({ bucket, paths })
  }

  // Second pass: remove the files, up to 100 paths per request.
  for (const { bucket, paths } of toDelete) {
    for (let i = 0; i < paths.length; i += PAGE_SIZE) {
      const { error } = await admin.storage.from(bucket).remove(paths.slice(i, i + PAGE_SIZE))
      if (error) throw new Error(`removing files from ${bucket}: ${error.message}`)
    }
  }

  // Removes the login. The database then removes their profile and listings (on delete cascade).
  const { error } = await admin.auth.admin.deleteUser(userId)
  if (error) throw new Error(`deleteUser: ${error.message}`)
}

// Storage's list() returns one folder level, at most `limit` items at a time.
// Items with id === null are sub-folders, so we look inside those too.
// We collect every path first and delete afterwards, so deleting can't shift the pages we read.
//   depth   - 0 for <uid>/ itself, 1 for <uid>/sub/, and so on (capped at MAX_DEPTH)
//   counter - files found so far, shared across all buckets (capped at MAX_FILES)
// Going over either cap throws, which makes the whole request a 500 before anything is deleted.
async function listAllFiles(
  bucket: BucketApi,
  folder: string,
  depth: number,
  counter: { files: number },
): Promise<string[]> {
  if (depth > MAX_DEPTH) throw new Error(`folders are nested more than ${MAX_DEPTH} deep`)
  const files: string[] = []
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await bucket.list(folder, { limit: PAGE_SIZE, offset })
    if (error) throw new Error(`listing ${folder}: ${error.message}`)
    const items = data ?? []

    for (const item of items) {
      const path = `${folder}/${item.name}`
      if (item.id === null) {
        files.push(...(await listAllFiles(bucket, path, depth + 1, counter)))
      } else {
        counter.files += 1
        if (counter.files > MAX_FILES) throw new Error(`more than ${MAX_FILES} files to delete`)
        files.push(path)
      }
    }
    if (items.length < PAGE_SIZE) return files
  }
}

// ---------- Small helpers ----------

// Returns the `password` string from a JSON body like { "password": "..." }, or null if the body
// is missing, isn't JSON, or has no non-empty string password. Never logs anything.
async function readPassword(req: Request): Promise<string | null> {
  try {
    const body = await req.json()
    const password = body?.password
    return typeof password === 'string' && password !== '' ? password : null
  } catch {
    return null
  }
}

function json(status: number, body: unknown, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...extraHeaders },
  })
}

// The user sees a plain message. The details go to the function logs (Supabase dashboard).
function serverError(): Response {
  return json(500, { error: 'Could not delete your account. Please try again later.' })
}

// Logs what went wrong WITHOUT the request headers, so the login token never ends up in logs.
function logError(step: string, err: unknown) {
  const message = err instanceof Error ? err.message : String(err)
  console.error(`delete-account: failed while ${step}: ${message}`)
}

// SET-05: tests for the delete-account Edge Function.
// Run them with:  cd supabase/functions/delete-account && deno test
//
// Why "delete_test.ts" and not "delete.test.ts"? Deno runs both names, but Vitest (npm test)
// would ALSO pick up "*.test.ts" files and fail on the `jsr:` import below. The underscore
// keeps this file Deno-only.
//
// No real Supabase is used. We pass in fake clients that remember what they were asked to do.
import { assertEquals } from 'jsr:@std/assert@1'
import { handleRequest, MAX_DEPTH, MAX_FILES } from './handler.ts'

const ALICE = '11111111-1111-4111-8111-111111111111'
const ALICE_EMAIL = 'alice@northeastern.edu'
const BOB = '22222222-2222-4222-8222-222222222222'
// Alice's real password in these tests. Any other password counts as wrong.
const GOOD_PASSWORD = 'correct horse battery'

// ---------- Fakes ----------

// A fake Storage bucket. It holds full file paths like "<uid>/avatar" and answers list()
// the way Supabase does: one folder level at a time, folders have id null, paged by limit/offset.
function fakeBucket(paths: string[]) {
  const files = new Set(paths)
  const listCalls: string[] = []
  const removeCalls: string[][] = []
  return {
    files,
    listCalls,
    removeCalls,
    list(folder: string, options: { limit: number; offset: number }) {
      listCalls.push(folder)
      const children = new Map<string, { name: string; id: string | null }>()
      for (const path of files) {
        if (!path.startsWith(`${folder}/`)) continue
        const rest = path.slice(folder.length + 1)
        const [first, ...more] = rest.split('/')
        children.set(first, { name: first, id: more.length > 0 ? null : `id-${path}` })
      }
      const sorted = [...children.values()].sort((a, b) => a.name.localeCompare(b.name))
      const page = sorted.slice(options.offset, options.offset + options.limit)
      return Promise.resolve({ data: page, error: null })
    },
    remove(toRemove: string[]) {
      removeCalls.push(toRemove)
      for (const path of toRemove) files.delete(path)
      return Promise.resolve({ data: [], error: null })
    },
  }
}

type FakeOptions = {
  // Which user the JWT belongs to. null means the token is invalid.
  caller?: string | null
  buckets?: Record<string, string[]>
  deleteUserError?: { message: string } | null
  // Makes verifyPassword throw, like a network error talking to Supabase Auth.
  verifyPasswordThrows?: boolean
}

function makeDeps(options: FakeOptions = {}) {
  const caller = options.caller === undefined ? ALICE : options.caller
  const buckets: Record<string, ReturnType<typeof fakeBucket>> = {
    'avatars': fakeBucket(options.buckets?.['avatars'] ?? []),
    'listing-photos': fakeBucket(options.buckets?.['listing-photos'] ?? []),
  }
  const deletedUsers: string[] = []
  const getUserCalls: string[] = []
  const userClientHeaders: string[] = []
  // Every (email, password) pair the function asked us to check.
  const verifyCalls: Array<[string, string]> = []

  const deps = {
    createUserClient(authHeader: string) {
      userClientHeaders.push(authHeader)
      return {
        auth: {
          getUser(jwt: string) {
            getUserCalls.push(jwt)
            if (caller === null) {
              return Promise.resolve({ data: { user: null }, error: { message: 'invalid JWT' } })
            }
            return Promise.resolve({ data: { user: { id: caller, email: ALICE_EMAIL } }, error: null })
          },
        },
      }
    },
    verifyPassword(email: string, password: string) {
      verifyCalls.push([email, password])
      if (options.verifyPasswordThrows) return Promise.reject(new Error('auth is down'))
      return Promise.resolve(email === ALICE_EMAIL && password === GOOD_PASSWORD)
    },
    admin: {
      storage: {
        from(bucket: string) {
          const found = buckets[bucket]
          if (!found) throw new Error(`unexpected bucket ${bucket}`)
          return found
        },
      },
      auth: {
        admin: {
          deleteUser(id: string) {
            deletedUsers.push(id)
            return Promise.resolve({ data: {}, error: options.deleteUserError ?? null })
          },
        },
      },
    },
  }
  return { deps, buckets, deletedUsers, getUserCalls, userClientHeaders, verifyCalls }
}

// A POST like the browser sends: the login token in the header, the password in the body.
// Pass `null` as the body to send no body at all, or a string to send it as-is (not JSON).
function post(
  headers: Record<string, string> = { Authorization: 'Bearer good-token' },
  body: unknown = { password: GOOD_PASSWORD },
) {
  return new Request('http://localhost/delete-account', {
    method: 'POST',
    headers,
    body: body === null ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  })
}

// Runs `fn` while recording everything written with console.error, then puts console.error back.
async function captureErrors(fn: () => Promise<unknown>): Promise<string[]> {
  const lines: string[] = []
  const original = console.error
  console.error = (...args: unknown[]) => { lines.push(args.map(String).join(' ')) }
  try {
    await fn()
  } finally {
    console.error = original
  }
  return lines
}

// ---------- Tests ----------

Deno.test('OPTIONS (CORS preflight) answers ok and deletes nothing', async () => {
  const { deps, deletedUsers } = makeDeps()
  const res = await handleRequest(new Request('http://localhost/', { method: 'OPTIONS' }), deps)

  assertEquals(res.status, 200)
  assertEquals(res.headers.get('Access-Control-Allow-Methods'), 'POST, OPTIONS')
  assertEquals(deletedUsers, [])
})

// CORS (SET-05 hardening): only our own sites may read this function's answers in a browser.
const preflightFrom = (origin: string) =>
  new Request('http://localhost/', { method: 'OPTIONS', headers: { Origin: origin } })

for (const origin of [
  'https://huskyexchange.vercel.app', // production
  'https://huskyexchange.org', // production, custom domain (OPS-07)
  'https://huskyexchange-c0160qeht-f26-group.vercel.app', // a PR preview deploy
  'http://localhost:5173', // npm run dev
  'http://localhost:5174',
]) {
  Deno.test(`CORS allows our own origin: ${origin}`, async () => {
    const { deps } = makeDeps()
    const res = await handleRequest(preflightFrom(origin), deps)
    assertEquals(res.status, 200)
    assertEquals(res.headers.get('Access-Control-Allow-Origin'), origin)
    assertEquals(res.headers.get('Vary'), 'Origin')
  })
}

for (const origin of [
  'https://evil.example',
  'https://huskyexchange.vercel.app.evil.example', // look-alike: ours as a prefix
  'https://huskyexchange-x-f26-group.vercel.app.evil.example', // look-alike preview
  'https://evil-f26-group.vercel.app', // someone else's Vercel project
  'http://huskyexchange.vercel.app', // http, not https
  'https://huskyexchange.org.evil.example', // look-alike: the custom domain as a prefix
  'https://evilhuskyexchange.org', // look-alike: the custom domain as a suffix
  'https://huskyexchangexorg', // the dot must be a real dot, not "any character"
  'http://huskyexchange.org', // http, not https
  'https://www.huskyexchange.org', // www only redirects to huskyexchange.org, so it never calls us
]) {
  Deno.test(`CORS does not allow other origins: ${origin}`, async () => {
    const { deps } = makeDeps()
    const res = await handleRequest(preflightFrom(origin), deps)
    assertEquals(res.headers.get('Access-Control-Allow-Origin'), null)
  })
}

Deno.test('error answers to our site also carry CORS, so the page can show the message', async () => {
  const { deps } = makeDeps()
  const res = await handleRequest(
    new Request('http://localhost/', { method: 'POST', headers: { Origin: 'https://huskyexchange.vercel.app' } }),
    deps,
  )
  assertEquals(res.status, 401)
  assertEquals(res.headers.get('Access-Control-Allow-Origin'), 'https://huskyexchange.vercel.app')
})

Deno.test('any method other than POST gets 405', async () => {
  const { deps, deletedUsers } = makeDeps()
  const res = await handleRequest(new Request('http://localhost/', { method: 'GET' }), deps)

  assertEquals(res.status, 405)
  assertEquals((await res.json()).error, 'Method not allowed. Use POST.')
  assertEquals(deletedUsers, [])
})

Deno.test('no Authorization header gets 401 and deletes nothing', async () => {
  const { deps, deletedUsers, getUserCalls } = makeDeps()
  const res = await handleRequest(post({}), deps)

  assertEquals(res.status, 401)
  assertEquals((await res.json()).error, 'You need to be signed in to delete your account.')
  assertEquals(getUserCalls, [])
  assertEquals(deletedUsers, [])
})

Deno.test('an invalid token gets 401 and deletes nothing', async () => {
  const { deps, deletedUsers, buckets } = makeDeps({
    caller: null,
    buckets: { 'avatars': [`${ALICE}/avatar`] },
  })
  const res = await handleRequest(post(), deps)

  assertEquals(res.status, 401)
  assertEquals(deletedUsers, [])
  assertEquals(buckets['avatars'].removeCalls, [])
})

Deno.test('the token is checked with getUser and the user client gets the same header', async () => {
  const { deps, getUserCalls, userClientHeaders } = makeDeps()
  await handleRequest(post({ Authorization: 'Bearer good-token' }), deps)

  assertEquals(getUserCalls, ['good-token'])
  assertEquals(userClientHeaders, ['Bearer good-token'])
})

Deno.test("deletes only the caller's own folder in both buckets", async () => {
  const { deps, buckets } = makeDeps({
    buckets: {
      'avatars': [`${ALICE}/avatar`, `${BOB}/avatar`],
      'listing-photos': [`${ALICE}/desk.jpg`, `${ALICE}/lamp.jpg`, `${BOB}/bike.jpg`],
    },
  })
  const res = await handleRequest(post(), deps)

  assertEquals(res.status, 200)
  assertEquals([...buckets['avatars'].files], [`${BOB}/avatar`])
  assertEquals([...buckets['listing-photos'].files], [`${BOB}/bike.jpg`])
  // It only ever looked inside Alice's folder.
  assertEquals(buckets['avatars'].listCalls, [ALICE])
  assertEquals(buckets['listing-photos'].listCalls, [ALICE])
})

Deno.test('calls deleteUser with the caller id, even if the body names someone else', async () => {
  const { deps, deletedUsers, buckets } = makeDeps({
    buckets: { 'avatars': [`${BOB}/avatar`] },
  })
  const res = await handleRequest(post(undefined, { password: GOOD_PASSWORD, userId: BOB, user_id: BOB }), deps)

  assertEquals(res.status, 200)
  assertEquals(await res.json(), { deleted: true })
  assertEquals(deletedUsers, [ALICE])
  assertEquals([...buckets['avatars'].files], [`${BOB}/avatar`])
})

Deno.test('pages through more than one page of files, including sub-folders', async () => {
  const many = Array.from({ length: 250 }, (_, i) => `${ALICE}/photo-${String(i).padStart(3, '0')}.jpg`)
  const nested = [`${ALICE}/old/one.jpg`, `${ALICE}/old/two.jpg`]
  const { deps, buckets } = makeDeps({ buckets: { 'listing-photos': [...many, ...nested] } })

  const res = await handleRequest(post(), deps)

  assertEquals(res.status, 200)
  assertEquals(buckets['listing-photos'].files.size, 0)
  // Removed in batches of at most 100 paths.
  for (const batch of buckets['listing-photos'].removeCalls) {
    assertEquals(batch.length <= 100, true)
  }
})

Deno.test('a Storage error stops before deleting the user and returns a generic 500', async () => {
  const { deps, deletedUsers } = makeDeps({ buckets: { 'avatars': [`${ALICE}/avatar`] } })
  deps.admin.storage.from = () => ({
    list: () => Promise.resolve({ data: null, error: { message: 'storage is down' } }),
    remove: () => Promise.resolve({ data: null, error: null }),
  }) as unknown as ReturnType<typeof fakeBucket>

  const res = await handleRequest(post(), deps)

  assertEquals(res.status, 500)
  assertEquals((await res.json()).error, 'Could not delete your account. Please try again later.')
  assertEquals(deletedUsers, [])
})

Deno.test('a deleteUser error returns a generic 500', async () => {
  const { deps } = makeDeps({ deleteUserError: { message: 'database error' } })
  const res = await handleRequest(post(), deps)

  assertEquals(res.status, 500)
  assertEquals((await res.json()).error, 'Could not delete your account. Please try again later.')
})

// ---------- Re-authentication: the current password is checked on the server ----------

Deno.test('a missing password gets 400 and deletes nothing', async () => {
  const { deps, deletedUsers, buckets, verifyCalls } = makeDeps({ buckets: { 'avatars': [`${ALICE}/avatar`] } })
  const res = await handleRequest(post(undefined, {}), deps)

  assertEquals(res.status, 400)
  assertEquals((await res.json()).error, 'Please enter your current password.')
  assertEquals(verifyCalls, [])
  assertEquals(deletedUsers, [])
  assertEquals(buckets['avatars'].removeCalls, [])
})

Deno.test('no body, a non-JSON body, an empty or non-string password all get 400', async () => {
  for (const body of [null, 'not json', { password: '' }, { password: 12345678 }, { password: null }]) {
    const { deps, deletedUsers, verifyCalls } = makeDeps()
    const res = await handleRequest(post(undefined, body), deps)

    assertEquals(res.status, 400)
    assertEquals(verifyCalls, [])
    assertEquals(deletedUsers, [])
  }
})

Deno.test('a wrong password gets 403 and deletes nothing', async () => {
  const { deps, deletedUsers, buckets } = makeDeps({
    buckets: { 'avatars': [`${ALICE}/avatar`], 'listing-photos': [`${ALICE}/desk.jpg`] },
  })
  const res = await handleRequest(post(undefined, { password: 'wrong password' }), deps)

  assertEquals(res.status, 403)
  assertEquals(await res.json(), { error: 'Password is incorrect.' })
  assertEquals(deletedUsers, [])
  assertEquals(buckets['avatars'].removeCalls, [])
  assertEquals(buckets['listing-photos'].removeCalls, [])
  assertEquals(buckets['avatars'].files.size, 1)
})

Deno.test("the password is checked against the TOKEN's email, then the account is deleted", async () => {
  const { deps, deletedUsers, verifyCalls } = makeDeps()
  // Even if the body names another email, only the email from the verified token is used.
  const res = await handleRequest(post(undefined, { password: GOOD_PASSWORD, email: 'bob@northeastern.edu' }), deps)

  assertEquals(res.status, 200)
  assertEquals(verifyCalls, [[ALICE_EMAIL, GOOD_PASSWORD]])
  assertEquals(deletedUsers, [ALICE])
})

Deno.test('an invalid token gets 401 before the password is even checked', async () => {
  const { deps, verifyCalls } = makeDeps({ caller: null })
  const res = await handleRequest(post(), deps)

  assertEquals(res.status, 401)
  assertEquals(verifyCalls, [])
})

Deno.test('if checking the password fails (not wrong, just broken) it returns 500 and deletes nothing', async () => {
  const { deps, deletedUsers } = makeDeps({ verifyPasswordThrows: true })
  const res = await handleRequest(post(), deps)

  assertEquals(res.status, 500)
  assertEquals(deletedUsers, [])
})

Deno.test('the password never appears in the logs', async () => {
  // Make every step after the password check fail, so the function logs as much as it can.
  const { deps } = makeDeps({ deleteUserError: { message: 'database error' } })
  const lines = await captureErrors(() => handleRequest(post(), deps))
  const lines2 = await captureErrors(() => handleRequest(post(), makeDeps({ verifyPasswordThrows: true }).deps))

  assertEquals(lines.length > 0 && lines2.length > 0, true)
  assertEquals([...lines, ...lines2].some((line) => line.includes(GOOD_PASSWORD)), false)
})

// ---------- Safety caps on listing files ----------

Deno.test('folders nested deeper than MAX_DEPTH stop everything with 500, and nothing is deleted', async () => {
  // A path MAX_DEPTH + 2 folders deep, e.g. <uid>/a/a/a/a/a/a/deep.jpg
  const deep = `${ALICE}/${Array(MAX_DEPTH + 2).fill('a').join('/')}/deep.jpg`
  const { deps, deletedUsers, buckets } = makeDeps({
    buckets: { 'avatars': [`${ALICE}/avatar`], 'listing-photos': [deep] },
  })
  const res = await handleRequest(post(), deps)

  assertEquals(res.status, 500)
  assertEquals(deletedUsers, [])
  // Not even the avatar in the OTHER bucket was removed: we list everything before deleting anything.
  assertEquals(buckets['avatars'].removeCalls, [])
  assertEquals(buckets['listing-photos'].removeCalls, [])
})

Deno.test('more than MAX_FILES files stops everything with 500, and nothing is deleted', async () => {
  const tooMany = Array.from({ length: MAX_FILES + 1 }, (_, i) => `${ALICE}/p-${String(i).padStart(5, '0')}.jpg`)
  const { deps, deletedUsers, buckets } = makeDeps({
    buckets: { 'avatars': [`${ALICE}/avatar`], 'listing-photos': tooMany },
  })
  const res = await handleRequest(post(), deps)

  assertEquals(res.status, 500)
  assertEquals(deletedUsers, [])
  assertEquals(buckets['avatars'].removeCalls, [])
  assertEquals(buckets['listing-photos'].removeCalls, [])
})

Deno.test('exactly MAX_DEPTH levels of folders is still allowed', async () => {
  const deepest = `${ALICE}/${Array(MAX_DEPTH).fill('a').join('/')}/ok.jpg`
  const { deps, deletedUsers, buckets } = makeDeps({ buckets: { 'listing-photos': [deepest] } })
  const res = await handleRequest(post(), deps)

  assertEquals(res.status, 200)
  assertEquals(deletedUsers, [ALICE])
  assertEquals(buckets['listing-photos'].files.size, 0)
})

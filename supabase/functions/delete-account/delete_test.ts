// SET-05: tests for the delete-account Edge Function.
// Run them with:  cd supabase/functions/delete-account && deno test
//
// Why "delete_test.ts" and not "delete.test.ts"? Deno runs both names, but Vitest (npm test)
// would ALSO pick up "*.test.ts" files and fail on the `jsr:` import below. The underscore
// keeps this file Deno-only.
//
// No real Supabase is used. We pass in fake clients that remember what they were asked to do.
import { assertEquals } from 'jsr:@std/assert@1'
import { handleRequest } from './handler.ts'

const ALICE = '11111111-1111-4111-8111-111111111111'
const BOB = '22222222-2222-4222-8222-222222222222'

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
            return Promise.resolve({ data: { user: { id: caller } }, error: null })
          },
        },
      }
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
  return { deps, buckets, deletedUsers, getUserCalls, userClientHeaders }
}

function post(headers: Record<string, string> = { Authorization: 'Bearer good-token' }, body?: unknown) {
  return new Request('http://localhost/delete-account', {
    method: 'POST',
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

// ---------- Tests ----------

Deno.test('OPTIONS (CORS preflight) answers ok and deletes nothing', async () => {
  const { deps, deletedUsers } = makeDeps()
  const res = await handleRequest(new Request('http://localhost/', { method: 'OPTIONS' }), deps)

  assertEquals(res.status, 200)
  assertEquals(res.headers.get('Access-Control-Allow-Methods'), 'POST, OPTIONS')
  assertEquals(deletedUsers, [])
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
  const res = await handleRequest(post(undefined, { userId: BOB, user_id: BOB }), deps)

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

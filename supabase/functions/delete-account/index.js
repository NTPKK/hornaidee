import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
}

const admin = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'), {
  auth: { persistSession: false, autoRefreshToken: false }
})

const reply = (status, body) => Response.json(body, { status, headers: cors })

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (request.method !== 'POST') return reply(405, { error: 'method_not_allowed' })

  const token = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1]
  if (!token) return reply(401, { error: 'unauthorized' })

  try {
    const { data: { user }, error: authError } = await admin.auth.getUser(token)
    if (authError || !user) return reply(401, { error: 'unauthorized' })

    // Avatar uploads belong to this user's folder. Remove files via Storage before Auth deletion.
    const avatars = admin.storage.from('avatars')
    const pageSize = 100
    const paths = []
    for (let offset = 0; ; offset += pageSize) {
      const { data: files, error } = await avatars.list(user.id, {
        limit: pageSize, offset, sortBy: { column: 'name', order: 'asc' }
      })
      if (error) throw error
      paths.push(...files.filter(file => file.id).map(file => user.id + '/' + file.name))
      if (files.length < pageSize) break
    }

    for (let start = 0; start < paths.length; start += pageSize) {
      const { error } = await avatars.remove(paths.slice(start, start + pageSize))
      if (error) throw error
    }

    const { error } = await admin.auth.admin.deleteUser(user.id)
    if (error && error.code !== 'user_not_found') throw error
    return reply(200, { deleted: true })
  } catch (error) {
    console.error('Account deletion failed', error.code || error.name)
    return reply(500, { error: 'delete_failed' })
  }
})

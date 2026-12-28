import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 })
  const { data: caller } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (caller?.role !== 'admin') return NextResponse.json({ error: 'Admins only.' }, { status: 403 })
  const body = await request.json().catch(() => null)
  const id = body?.id
  if (typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) || id === user.id) {
    return NextResponse.json({ error: 'Invalid teammate.' }, { status: 400 })
  }
  const admin = createAdminClient()
  const { data: owner, error: ownerError } = await admin.from('profiles').select('id').eq('role', 'admin').order('created_at').order('id').limit(1).single()
  if (ownerError || !owner) return NextResponse.json({ error: 'Unable to verify owner.' }, { status: 503 })
  if (owner.id === id) return NextResponse.json({ error: 'Cannot remove the owner.' }, { status: 403 })
  const { data, error } = await admin.from('profiles').update({ role: 'customer' }).eq('id', id).eq('role', 'admin').select('id').maybeSingle()
  if (error || !data) return NextResponse.json({ error: 'Could not remove teammate.' }, { status: 409 })
  return NextResponse.json({ ok: true })
}

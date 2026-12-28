import CustomersWorkspace from '@/components/CustomersWorkspace'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import AppShell from '@/components/AppShell'
import { ADMIN_NAV } from '@/lib/nav'
import { customerStatus } from '@/lib/customers'

export default async function AdminCustomers() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const {data: profile} = await supabase.from('profiles').select('role').eq('id',user.id).single()
  if (profile?.role !== 'admin') redirect('/dashboard')
  const [customerResult, orderResult] = await Promise.all([
    supabase.from('profiles').select('id, company, email, created_at', {count:'exact'}).eq('role', 'customer').order('created_at',{ascending:false}).limit(1000),
    supabase.from('orders').select('customer_id, amount, status',{count:'exact'}).limit(1000),
  ])
  const loadFailed = !!(customerResult.error || orderResult.error)
  if (loadFailed) console.error('customers query failed', { profiles: customerResult.error?.code, data: orderResult.error?.code })
  const customers = customerResult.data
  const orders = orderResult.data

  const ordersByCustomer = new Map<string, { count: number; spent: number }>()
  for (const o of orders ?? []) {
    const cur = ordersByCustomer.get(o.customer_id) || { count: 0, spent: 0 }
    cur.count += 1
    if (o.status !== 'cancelled') cur.spent += Number(o.amount) || 0
    ordersByCustomer.set(o.customer_id, cur)
  }

  const rows = (customers ?? []).map((c) => {
    const agg = ordersByCustomer.get(c.id) || { count: 0, spent: 0 }
    return { ...c, orderCount: agg.count, spent: agg.spent, status: customerStatus(agg.count, c.created_at) }
  })

  return (
    <AppShell title="Customers" subtitle="Everyone who has access to your portal." userEmail={user?.email} nav={ADMIN_NAV}>
      {loadFailed ? <div role="alert" style={{padding:16}}>Unable to load complete customers data. Refresh to retry.</div> : null}
      <CustomersWorkspace rows={rows} ordersComplete={!orderResult.error && orderResult.count !== null && orderResult.count === (orders?.length ?? 0)} customersComplete={!customerResult.error && customerResult.count !== null && customerResult.count === rows.length}/>
    </AppShell>
  )
}

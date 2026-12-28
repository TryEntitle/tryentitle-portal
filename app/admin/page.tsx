import { createClient } from '@/lib/supabase/server'
import AppShell from '@/components/AppShell'
import AnalyticsView from '@/components/AnalyticsView'
import { ADMIN_NAV } from '@/lib/nav'

// Analytics. RLS lets admins read every customer's rows; AnalyticsView does
// all the range-filtering/bucketing client-side so switching ranges is
// instant (no refetch). Payouts feed Funds received / P&L expense.
export default async function Admin() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const [customersResult, ordersResult, payoutsResult] = await Promise.all([
    supabase.from('profiles').select('id, company, role'),
    supabase.from('orders').select('id, amount, status, created_at, customer_id').order('created_at', { ascending: false }),
    supabase.from('payouts').select('amount, status, created_at').order('created_at', { ascending: false }),
  ])
  if (customersResult.error || ordersResult.error || payoutsResult.error) {
    console.error('Analytics query failed', { profiles: customersResult.error?.code, orders: ordersResult.error?.code, payouts: payoutsResult.error?.code })
  }
  const customers = customersResult.data
  const orders = ordersResult.data
  const payouts = payoutsResult.data

  return (
    <AppShell
      title="Analytics"
      subtitle="Sales, revenue and user activity."
      userEmail={user?.email}
      nav={ADMIN_NAV}
    >
      {(customersResult.error || ordersResult.error || payoutsResult.error) && (
        <div role="alert" style={{ padding: 16, marginBottom: 16, border: '1px solid #e16e38', borderRadius: 12 }}>
          Some analytics data is unavailable. Affected totals may be incomplete. Refresh to retry.
        </div>
      )}
      <AnalyticsView orders={orders ?? []} customers={customers ?? []} payouts={payouts ?? []} />
    </AppShell>
  )
}

'use client'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { colors } from '@/lib/theme'

export default function LogoutButton() {
  const router = useRouter()
  async function logout() {
    await createClient().auth.signOut()
    router.push('/login')
    router.refresh()
  }
  return (
    <button
      onClick={logout}
      style={{
        padding: '6px 10px',
        borderRadius: 6,
        border: `1px solid ${colors.layout.divider}`,
        background: 'transparent',
        color: colors.content.secondary,
        fontSize: 13,
        cursor: 'pointer',
      }}
    >
      Log out
    </button>
  )
}

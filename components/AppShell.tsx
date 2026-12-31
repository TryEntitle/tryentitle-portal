'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import LogoutButton from '@/components/LogoutButton'
import IconButton from '@/components/IconButton'
import {
  MailIcon,
  BellIcon,
  DashboardIcon,
  UsersIcon,
  MegaphoneIcon,
  HelpIcon,
  OrdersIcon,
  MenuIcon,
  PulseIcon,
  PencilIcon,
  NoteIcon,
  BoardIcon,
  XIcon,
  PackageIcon,
  MessageIcon,
  CreditCardIcon,
  SettingsIcon,
} from '@/components/icons'
import type { IconKey, NavEntry, NavLink } from '@/lib/nav'
import { colors } from '@/lib/theme'
import { useIsMobile } from '@/lib/useIsMobile'
import HeaderSearch from '@/components/HeaderSearch'
import HeaderNotifications from '@/components/HeaderNotifications'
import BusinessInfoModal from '@/components/BusinessInfoModal'
import styles from '@/components/portal.module.css'

const ICONS: Record<IconKey, React.ComponentType<{ size?: number }>> = {
  dashboard: DashboardIcon,
  users: UsersIcon,
  megaphone: MegaphoneIcon,
  help: HelpIcon,
  orders: OrdersIcon,
  products: PackageIcon,
  messages: MessageIcon,
  payouts: CreditCardIcon,
  settings: SettingsIcon,
  inbox: BellIcon,
  leads: UsersIcon,
  infrastructure: PulseIcon,
  preview: PencilIcon,
  notes: NoteIcon,
  whiteboards: BoardIcon,
}

function NavLinkRow({ label, href, icon, active, compact }: NavLink & { active: boolean; compact: boolean }) {
  const Icon = ICONS[icon]
  return (
    <Link href={href} className={styles.link} aria-label={label} aria-current={active ? 'page' : undefined} title={compact ? label : undefined}>
      <Icon size={15} />
      {!compact && <span>{label}</span>}
    </Link>
  )
}

// Detail pages keep their parent highlighted; the two home routes match exactly
// because every other route sits underneath them.
function isActive(pathname: string, href: string) {
  if (href === '/admin' || href === '/dashboard') return pathname === href
  return pathname === href || pathname.startsWith(`${href}/`)
}

export default function AppShell({
  title,
  subtitle,
  userEmail,
  nav,
  children,
}: {
  title: string
  subtitle?: string
  userEmail?: string
  nav: NavEntry[]
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const [openPanel, setOpenPanel] = useState<'mail' | 'bell' | null>(null)
  const isMobile = useIsMobile()
  const [navOpen, setNavOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  useEffect(() => { try { setCollapsed(localStorage.getItem('workspace-sidebar') === 'compact') } catch {} }, [])
  const compact = collapsed && !isMobile
  function toggleSidebar() { const next = !collapsed; setCollapsed(next); try { localStorage.setItem('workspace-sidebar', next ? 'compact' : 'expanded') } catch {} }
  const drawer = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!navOpen || !isMobile) return
    const previous = document.activeElement as HTMLElement | null
    const panel = drawer.current
    if (!panel) return
    const controls = () => Array.from(panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), [tabindex="0"]')).filter(el => el.getClientRects().length > 0)
    controls()[0]?.focus()
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); setNavOpen(false) }
      if (e.key !== 'Tab') return
      const items = controls()
      const first = items[0], last = items[items.length - 1]
      if (!first) { e.preventDefault(); return }
      if (!panel.contains(document.activeElement) || (e.shiftKey && document.activeElement === first) || (!e.shiftKey && document.activeElement === last)) {
        e.preventDefault(); (e.shiftKey ? last : first).focus()
      }
    }
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('keydown', key); previous?.focus() }
  }, [navOpen, isMobile])
  // The route identifies the shell; server-side authorization remains unchanged.
  const isAdminShell = pathname === '/admin' || pathname.startsWith('/admin/')

  // Closing the drawer on navigation needs the pathname itself, not a
  // click handler per link — Link's own navigation already happened by
  // the time a click handler would fire the state update.
  useEffect(() => {
    setNavOpen(false)
  }, [pathname])

  const sections: { label: string; links: NavLink[] }[] = []
  for (const link of nav) {
    const label = link.section ?? ''
    const last = sections[sections.length - 1]
    if (last && last.label === label) last.links.push(link)
    else sections.push({ label, links: [link] })
  }

  return (
    <div className={styles.shell}>
      {isMobile && navOpen && <div className={styles.scrim} onClick={() => setNavOpen(false)} />}
      <aside
        ref={drawer}
        role={isMobile && navOpen ? 'dialog' : undefined}
        aria-modal={isMobile && navOpen ? true : undefined}
        id="workspace-navigation"
        aria-label="Workspace sidebar"
        className={[styles.sidebar, compact && styles.compact, navOpen && styles.open].filter(Boolean).join(' ')}
      >
        <div className={styles.brand}>
          <span className={styles.brandMark}>T</span>
          {!compact && <b>TryEntitle</b>}
          {isMobile && (
            <button aria-label="Close menu" className={styles.close} onClick={() => setNavOpen(false)}>
              <XIcon size={16} />
            </button>
          )}
        </div>
        <nav aria-label="Workspace navigation" className={styles.nav}>
          {sections.map((section) => (
            <div key={section.label} className={styles.section}>
              {section.label && !compact && <small>{section.label}</small>}
              {section.links.map((link) => (
                <NavLinkRow key={link.href} {...link} compact={compact} active={isActive(pathname, link.href)} />
              ))}
            </div>
          ))}
        </nav>
        <div className={styles.account}>
          {!compact && <a href="mailto:hello@tryentitle.tech">Get support</a>}
          {userEmail && !compact && <span>{userEmail}</span>}
          <LogoutButton />
        </div>
      </aside>

      <main aria-hidden={isMobile && navOpen ? true : undefined} className={styles.main}>
        <header className={styles.header}>
          <IconButton aria-label={isMobile ? 'Open menu' : compact ? 'Expand sidebar' : 'Collapse sidebar'} aria-controls="workspace-navigation" onClick={() => (isMobile ? setNavOpen(true) : toggleSidebar())}>
            <MenuIcon size={15} />
          </IconButton>
          <div className={styles.title}>
            <h1>{title}</h1>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <div className={styles.actions}>
            {isAdminShell && <HeaderSearch wide={isMobile} />}
            {isAdminShell ? (
              <HeaderNotifications />
            ) : (
              <div style={{ display: 'flex', gap: 10, position: 'relative' }}>
                <IconButton
                  title="Messages"
                  active={openPanel === 'mail'}
                  onClick={() => setOpenPanel(openPanel === 'mail' ? null : 'mail')}
                >
                  <MailIcon size={18} />
                </IconButton>
                <IconButton
                  title="Notifications"
                  active={openPanel === 'bell'}
                  onClick={() => setOpenPanel(openPanel === 'bell' ? null : 'bell')}
                  style={{ position: 'relative' }}
                >
                  <BellIcon size={18} />
                  <span
                    style={{
                      position: 'absolute',
                      top: 5,
                      right: 5,
                      width: 7,
                      height: 7,
                      borderRadius: '50%',
                      background: colors.secondary[500],
                      border: `1.5px solid ${colors.layout.surface}`,
                    }}
                  />
                </IconButton>

                {openPanel && (
                  <div
                    style={{
                      position: 'absolute',
                      top: 40,
                      right: openPanel === 'mail' ? 50 : 0,
                      width: 240,
                      background: colors.layout.surface,
                      border: `1px solid ${colors.layout.divider}`,
                      borderRadius: 12,
                      boxShadow: '0 8px 24px rgba(0,0,0,0.08)',
                      padding: 16,
                      zIndex: 10,
                    }}
                  >
                    <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                      {openPanel === 'mail' ? 'Messages' : 'Notifications'}
                    </div>
                    <div style={{ fontSize: 13, color: colors.content.muted }}>
                      {openPanel === 'mail' ? 'No new messages.' : 'No new notifications.'}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </header>
        <div className={styles.content}>{children}</div>
      </main>
      <BusinessInfoModal />
    </div>
  )
}

export type IconKey =
  | 'dashboard'
  | 'users'
  | 'megaphone'
  | 'help'
  | 'orders'
  | 'products'
  | 'messages'
  | 'payouts'
  | 'settings'
  | 'inbox'
  | 'leads'
  | 'infrastructure'
  | 'preview'
  | 'notes'
  | 'whiteboards'

export type NavLink = { label: string; href: string; icon: IconKey; section?: string }
export type NavEntry = NavLink

// Consecutive links sharing a section are rendered under one heading.
// Upcoming features opens the prototype, which runs on sample data only.
export const ADMIN_NAV: NavEntry[] = [
  { label: 'Dashboard', href: '/admin', icon: 'dashboard' },
  { label: 'Inbox', href: '/admin/inbox', icon: 'inbox' },
  { label: 'Messages', href: '/admin/messages', icon: 'messages' },
  { label: 'Notes', href: '/admin/notes', icon: 'notes', section: 'Your space' },
  { label: 'Whiteboards', href: '/admin/whiteboards', icon: 'whiteboards', section: 'Your space' },
  { label: 'Sales CRM', href: '/admin/crm', icon: 'leads', section: 'Company' },
  { label: 'Customers', href: '/admin/customers', icon: 'users', section: 'Company' },
  { label: 'Orders', href: '/admin/orders', icon: 'orders', section: 'Company' },
  { label: 'Products', href: '/admin/products', icon: 'products', section: 'Company' },
  { label: 'Payouts', href: '/admin/payouts', icon: 'payouts', section: 'Company' },
  { label: 'Promote', href: '/admin/promote', icon: 'megaphone', section: 'Workspace' },
  { label: 'Infrastructure', href: '/admin/infrastructure', icon: 'infrastructure', section: 'Workspace' },
  { label: 'Settings', href: '/admin/settings', icon: 'settings', section: 'Workspace' },
  { label: 'Help', href: '/admin/help', icon: 'help', section: 'Workspace' },
  { label: 'Upcoming features', href: '/prototype', icon: 'preview', section: 'Workspace' },
]

export const CUSTOMER_NAV: NavEntry[] = [
  { label: 'Dashboard', href: '/dashboard', icon: 'dashboard' },
  { label: 'Orders', href: '/dashboard/orders', icon: 'orders' },
  { label: 'Help', href: '/dashboard/help', icon: 'help' },
]

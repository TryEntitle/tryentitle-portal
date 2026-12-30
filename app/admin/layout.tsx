import styles from '@/components/portal.module.css'

// Applies the portal theme to every state of this route, including the
// loading, error and not-found screens that render outside AppShell.
export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className={styles.portal}>{children}</div>
}

// Design tokens. Default/primary/secondary/success/warning/danger scales,
// same structure as a standard design-system kit, filled with the
// TryEntitle brand hues instead of generic blue/purple. Each token is a CSS
// variable with its light value as the fallback; components/portal.module.css
// overrides them for the signed-in portal, so auth screens stay light.
export const colors = {
  layout: {
    background: 'var(--layout-background, #f6f5f3)',
    surface: 'var(--layout-surface, #ffffff)',
    divider: 'var(--layout-divider, #ececea)',
    focus: 'var(--layout-focus, #e16e38)',
    overlay: 'var(--layout-overlay, rgba(41, 41, 40, 0.45))',
  },
  content: {
    primary: 'var(--content-primary, #292928)',
    secondary: 'var(--content-secondary, #6a6a67)',
    muted: 'var(--content-muted, #8a8a87)',
    inverse: 'var(--content-inverse, #f6f5f3)',
  },
  default: {
    50: 'var(--default-50, #f6f5f3)',
    100: 'var(--default-100, #ececea)',
    200: 'var(--default-200, #d8d7d4)',
    300: 'var(--default-300, #b8b7b3)',
    400: 'var(--default-400, #8a8a87)',
    500: 'var(--default-500, #6a6a67)',
    600: 'var(--default-600, #4a4a47)',
    700: 'var(--default-700, #3a3a37)',
    800: 'var(--default-800, #292928)',
    900: 'var(--default-900, #1c1c1b)',
  },
  primary: {
    // teal
    50: 'var(--primary-50, #eef5f5)',
    100: 'var(--primary-100, #d7e8e9)',
    200: 'var(--primary-200, #b0d1d3)',
    300: 'var(--primary-300, #85b8bc)',
    400: 'var(--primary-400, #5a9ba0)',
    500: 'var(--primary-500, #2f6b72)',
    600: 'var(--primary-600, #255459)',
    700: 'var(--primary-700, #1d4247)',
    800: 'var(--primary-800, #163237)',
    900: 'var(--primary-900, #0f2225)',
  },
  secondary: {
    // orange — the brand accent
    50: 'var(--secondary-50, #fdf1ea)',
    100: 'var(--secondary-100, #fbdcc7)',
    200: 'var(--secondary-200, #f6b98e)',
    300: 'var(--secondary-300, #f09660)',
    400: 'var(--secondary-400, #e8813f)',
    500: 'var(--secondary-500, #e16e38)',
    600: 'var(--secondary-600, #b9541f)',
    700: 'var(--secondary-700, #943f17)',
    800: 'var(--secondary-800, #6e2e10)',
    900: 'var(--secondary-900, #4a1f0b)',
  },
  success: {
    50: 'var(--success-50, #ecfdf5)',
    100: 'var(--success-100, #d1fae5)',
    500: 'var(--success-500, #10b981)',
    600: 'var(--success-600, #047857)',
    700: 'var(--success-700, #065f46)',
  },
  warning: {
    50: 'var(--warning-50, #fffbeb)',
    100: 'var(--warning-100, #fef3c7)',
    500: 'var(--warning-500, #d97706)',
    600: 'var(--warning-600, #b45309)',
    700: 'var(--warning-700, #92400e)',
  },
  danger: {
    50: 'var(--danger-50, #fef2f2)',
    100: 'var(--danger-100, #fee2e2)',
    500: 'var(--danger-500, #dc2626)',
    600: 'var(--danger-600, #b91c1c)',
    700: 'var(--danger-700, #991b1b)',
  },
  // order status -> semantic color, reused by StatusBadge, DonutChart and
  // anywhere else that renders an order's status. Customer-activity
  // statuses (active/inactive) share the same map — distinct keys, so no
  // collision with the order-status ones above.
  status: {
    new: 'var(--status-new, #4338ca)',
    'in progress': 'var(--status-in-progress, #c2410c)',
    completed: 'var(--status-completed, #047857)',
    cancelled: 'var(--status-cancelled, #b91c1c)',
    active: 'var(--status-active, #b9541f)',
    inactive: 'var(--status-inactive, #4a4a47)',
    live: 'var(--status-live, #047857)',
    draft: 'var(--status-draft, #4a4a47)',
    paid: 'var(--status-paid, #047857)',
    'in transit': 'var(--status-in-transit, #b9541f)',
  } as Record<string, string>,
}

// Below this width AppShell collapses the sidebar into an off-canvas drawer.
export const breakpoints = {
  mobile: 860,
}

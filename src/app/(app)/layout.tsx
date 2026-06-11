import Link from 'next/link'
import { requireUser } from '@/lib/auth'
import { logout } from '@/actions/auth'
import { NAV_ITEMS, ROLE_LABELS } from '@/app/(app)/nav-items'
import { MobileNav } from '@/components/mobile-nav'
import { Badge } from '@/components/ui/badge'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser()
  const navItems = NAV_ITEMS.filter((item) => item.roles.includes(user.role))
  const roleLabel = ROLE_LABELS[user.role]

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col w-56 bg-white border-r shrink-0">
        <div className="flex items-center h-14 px-5 border-b">
          <span className="font-bold text-sm text-gray-900">제안 관리 시스템</span>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center px-3 py-2 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="border-t px-4 py-4">
          <div className="text-sm font-medium text-gray-900">{user.name}</div>
          <div className="text-xs text-gray-500 mb-3">{user.department.name}</div>
          <form action={logout}>
            <button
              type="submit"
              className="text-sm text-red-600 hover:text-red-700 cursor-pointer"
            >
              로그아웃
            </button>
          </form>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex flex-col flex-1 overflow-hidden">
        {/* Desktop header */}
        <header className="hidden md:flex items-center justify-between h-14 px-6 bg-white border-b shrink-0">
          <div />
          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-700">{user.name}</span>
            <Badge variant="secondary">{roleLabel}</Badge>
            <form action={logout}>
              <button
                type="submit"
                className="text-sm text-red-600 hover:text-red-700 cursor-pointer"
              >
                로그아웃
              </button>
            </form>
          </div>
        </header>

        {/* Mobile nav (rendered at top on small screens) */}
        <MobileNav
          items={navItems}
          userName={user.name}
          userRole={roleLabel}
          logoutAction={logout}
        />

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  )
}

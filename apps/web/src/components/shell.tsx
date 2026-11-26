import { USER_ROLE_LABELS } from '@coroinha/contracts'
import { useQuery } from '@tanstack/react-query'
import { Check, LogOut, Menu, Monitor, Moon, Search, Sun, UserRound, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/features/auth'
import { api } from '@/lib/api'
import { setTheme, useTheme, type ThemePreference } from '@/lib/theme'
import { cn } from '@/lib/utils'
import { useCan } from './access'
import { CommandPalette } from './command-palette'
import { navigation } from './navigation'
import { Avatar } from './ui/avatar'
import { DropdownContent, DropdownItem, DropdownLabel, DropdownMenu, DropdownSeparator, DropdownTrigger } from './ui/menu'

function Brand() {
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => api<{ parishName: string }>('/api/settings'), staleTime: 300_000 })
  return (
    <Link to="/" className="flex items-center gap-3 rounded-lg px-2 py-1">
      <span className="grid size-9 place-items-center rounded-[10px] bg-[#c9a95f] text-[#0b1a33] shadow-[inset_0_-2px_0_rgb(0_0_0/0.12)]">
        <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <path d="M12 3v18M7 8h10" />
        </svg>
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block font-display text-[19px] text-white">Coroinhas</span>
        <span className="block truncate text-[11.5px] text-white/55">{settings.data?.parishName ?? 'Coordenação da pastoral'}</span>
      </span>
    </Link>
  )
}

function Sidebar({ onNavigate }: { onNavigate: () => void }) {
  const can = useCan()
  return (
    <nav aria-label="Principal" className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
      {navigation.map((group, index) => {
        const items = group.items.filter((item) => !item.permission || can(item.permission))
        if (!items.length) return null
        return (
          <div key={group.label ?? index}>
            {group.label ? <p className="mb-1.5 px-3 text-[11px] font-semibold tracking-[0.08em] text-white/40 uppercase">{group.label}</p> : null}
            <ul className="space-y-0.5">
              {items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'group relative flex h-9 items-center gap-3 rounded-lg px-3 text-[14px] font-medium transition-colors',
                        isActive ? 'bg-white/[0.09] text-white' : 'text-white/65 hover:bg-white/[0.05] hover:text-white',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive ? <span className="absolute top-2 bottom-2 -left-3 w-[3px] rounded-r-full bg-[#c9a95f]" /> : null}
                        <item.icon className={cn('size-[18px]', isActive ? 'text-[#d9bf86]' : 'text-white/50 group-hover:text-white/80')} strokeWidth={1.75} />
                        {item.label}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </nav>
  )
}

const themeOptions: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Claro', icon: Sun },
  { value: 'dark', label: 'Escuro', icon: Moon },
  { value: 'system', label: 'Igual ao sistema', icon: Monitor },
]

function UserMenu() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const theme = useTheme()
  if (!user) return null
  return (
    <DropdownMenu>
      <DropdownTrigger className="flex items-center gap-2.5 rounded-lg py-1 pr-2 pl-1 text-left transition hover:bg-surface-2" aria-label="Menu da conta">
        <Avatar name={user.name} className="size-8 text-xs" />
        <span className="hidden leading-tight sm:block">
          <span className="block max-w-40 truncate text-[13px] font-medium text-ink">{user.name}</span>
          <span className="block text-[11.5px] text-muted">{USER_ROLE_LABELS[user.role]}</span>
        </span>
      </DropdownTrigger>
      <DropdownContent className="w-60">
        <div className="px-2.5 py-2">
          <p className="truncate text-sm font-medium text-ink">{user.name}</p>
          <p className="truncate text-xs text-muted">{user.email}</p>
        </div>
        <DropdownSeparator />
        <DropdownItem asChild>
          <Link to="/conta">
            <UserRound />
            Minha conta
          </Link>
        </DropdownItem>
        <DropdownSeparator />
        <DropdownLabel>Aparência</DropdownLabel>
        {themeOptions.map((option) => (
          <DropdownItem
            key={option.value}
            icon={<option.icon />}
            onSelect={(event) => {
              event.preventDefault()
              setTheme(option.value)
            }}
          >
            <span className="flex-1">{option.label}</span>
            {theme === option.value ? <Check className="ml-auto !text-accent" /> : null}
          </DropdownItem>
        ))}
        <DropdownSeparator />
        <DropdownItem
          icon={<LogOut />}
          onSelect={async () => {
            await logout()
            navigate('/login')
          }}
        >
          Sair
        </DropdownItem>
      </DropdownContent>
    </DropdownMenu>
  )
}

export function AppShell() {
  const { user } = useAuth()
  const location = useLocation()
  const [drawer, setDrawer] = useState(false)
  const [palette, setPalette] = useState(false)

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [location.pathname])

  if (!user) return null

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[256px_1fr]">
      <a href="#conteudo" className="sr-only z-50 rounded-lg bg-surface px-3 py-2 focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Pular para o conteúdo
      </a>
      <aside
        className={cn(
          'no-print fixed inset-y-0 left-0 z-40 flex w-[264px] flex-col bg-[#0b1a33] transition-transform duration-300 lg:sticky lg:top-0 lg:h-dvh lg:w-auto lg:translate-x-0 dark:border-r dark:border-line dark:bg-[#0a1323]',
          drawer ? 'translate-x-0 shadow-lg' : '-translate-x-full',
        )}
        style={{
          backgroundImage:
            'radial-gradient(120% 60% at 0% 0%, rgb(201 169 95 / 0.10), transparent 60%), radial-gradient(80% 50% at 100% 100%, rgb(64 104 170 / 0.12), transparent 60%)',
        }}
      >
        <div className="flex items-center justify-between px-3 pt-4 pb-5">
          <Brand />
          <button className="grid size-9 place-items-center rounded-lg text-white/70 hover:bg-white/10 lg:hidden" onClick={() => setDrawer(false)} aria-label="Fechar menu">
            <X className="size-5" />
          </button>
        </div>
        <div className="px-3 pb-4">
          <button
            onClick={() => setPalette(true)}
            className="flex h-9 w-full items-center gap-2.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 text-[13px] text-white/55 transition hover:border-white/20 hover:text-white/80"
          >
            <Search className="size-4" />
            <span className="flex-1 text-left">Buscar</span>
            <kbd className="rounded border border-white/15 px-1.5 text-[10.5px] text-white/50">Ctrl K</kbd>
          </button>
        </div>
        <Sidebar onNavigate={() => setDrawer(false)} />
      </aside>
      {drawer ? <button className="fixed inset-0 z-30 animate-fade bg-[#060b16]/50 lg:hidden" aria-label="Fechar menu" onClick={() => setDrawer(false)} /> : null}

      <div className="min-w-0">
        <header className="no-print sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-line bg-bg/85 px-4 backdrop-blur-md lg:px-10">
          <button className="-ml-1 grid size-9 place-items-center rounded-lg text-ink-2 hover:bg-surface-2 lg:hidden" onClick={() => setDrawer(true)} aria-label="Abrir menu" aria-expanded={drawer}>
            <Menu className="size-5" />
          </button>
          <button onClick={() => setPalette(true)} className="grid size-9 place-items-center rounded-lg text-ink-2 hover:bg-surface-2 lg:hidden" aria-label="Buscar">
            <Search className="size-[18px]" />
          </button>
          <div className="flex-1" />
          <UserMenu />
        </header>
        <main id="conteudo" key={location.pathname} className="mx-auto w-full max-w-[1240px] animate-rise px-4 pt-7 pb-16 lg:px-10 lg:pt-9">
          <Outlet />
        </main>
      </div>
      <CommandPalette open={palette} onOpenChange={setPalette} />
    </div>
  )
}

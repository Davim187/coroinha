import { USER_ROLE_LABELS } from '@coroinha/contracts'
import { Check, ChevronsUpDown, LogOut, Menu, Monitor, Moon, Search, Sparkles, Sun, UserRound, X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/features/auth'
import { useBrand } from '@/lib/brand'
import { setTarcisioHidden, useTarcisioPrefs } from '@/lib/tarcisio'
import { setTheme, useTheme, type ThemePreference } from '@/lib/theme'
import { cn } from '@/lib/utils'
import { useCan } from './access'
import { CommandPalette } from './command-palette'
import { navigation } from './navigation'
import { ParishMark } from './parish-mark'
import { TarcisioCompanion } from './tarcisio/companion'
import { Avatar } from './ui/avatar'
import { DropdownContent, DropdownItem, DropdownLabel, DropdownMenu, DropdownSeparator, DropdownTrigger } from './ui/menu'

/** Medalhão e nome da paróquia no topo do menu. */
function Identity() {
  const brand = useBrand()
  const name = brand.data?.parishName
  return (
    <Link to="/" className="group flex flex-col items-center px-5 pt-6 pb-5 text-center outline-offset-[-4px]">
      <ParishMark logo={brand.data?.parishLogo} name={name} size={68} className="shadow-[0_10px_22px_-12px_rgb(60_30_10/0.55)] transition-transform duration-300 ease-out group-hover:scale-[1.03]" />
      <span className="mt-3 line-clamp-2 font-display text-[15px] leading-snug text-rail-ink">{name ?? 'Coroinhas'}</span>
    </Link>
  )
}

function Navigation({ onNavigate }: { onNavigate: () => void }) {
  const can = useCan()
  return (
    <nav aria-label="Principal" className="flex-1 space-y-5 overflow-y-auto pt-5 pb-5 pl-4 [scrollbar-width:none]">
      {navigation.map((group, index) => {
        const items = group.items.filter((item) => !item.permission || can(item.permission))
        if (!items.length) return null
        return (
          <div key={group.label ?? index}>
            {group.label ? <p className="mb-2 pl-4 text-[11px] font-bold tracking-[0.14em] text-rail-gold uppercase">{group.label}</p> : null}
            <ul className="space-y-1">
              {items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'flex h-10 items-center gap-3.5 rounded-l-full pl-4 text-[13px] font-semibold tracking-[0.06em] uppercase transition-colors duration-200',
                        isActive ? 'rail-tab text-brand dark:text-ink' : 'mr-4 rounded-r-full text-ink-2 hover:bg-surface-2 hover:text-rail-ink',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon className={cn('size-[19px] shrink-0', isActive ? 'text-brand dark:text-accent' : 'text-rail-gold')} strokeWidth={1.75} />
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

function AccountMenu({ trigger, align = 'end', side }: { trigger: ReactNode; align?: 'start' | 'end'; side?: 'top' }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const theme = useTheme()
  const tarcisio = useTarcisioPrefs()
  if (!user) return null
  return (
    <DropdownMenu>
      <DropdownTrigger asChild>{trigger}</DropdownTrigger>
      <DropdownContent className="w-64" align={align} side={side}>
        <div className="px-3 py-2">
          <p className="truncate text-[15px] font-semibold text-ink">{user.name}</p>
          <p className="truncate text-[13px] text-muted">{user.email}</p>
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
            {theme === option.value ? <Check className="ml-auto !text-accent-strong" /> : null}
          </DropdownItem>
        ))}
        <DropdownItem icon={<Sparkles />} onSelect={() => setTarcisioHidden(!tarcisio.hidden)}>
          {tarcisio.hidden ? 'Mostrar São Tarcísio' : 'Esconder São Tarcísio'}
        </DropdownItem>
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

/** Pessoa conectada, no pé do menu. */
function RailAccount() {
  const { user } = useAuth()
  if (!user) return null
  return (
    <div className="border-t border-rail-line p-3">
      <AccountMenu
        align="start"
        side="top"
        trigger={
          <button className="flex w-full items-center gap-3 rounded-2xl p-2 text-left transition-colors hover:bg-surface-2" aria-label="Menu da conta">
            <Avatar name={user.name} className="size-10 ring-2 ring-accent/60" />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[14.5px] font-semibold text-rail-ink">{user.name}</span>
              <span className="block truncate text-[12.5px] text-rail-muted">{USER_ROLE_LABELS[user.role]}</span>
            </span>
            <ChevronsUpDown className="size-4 shrink-0 text-rail-muted" />
          </button>
        }
      />
    </div>
  )
}

function ThemeToggle() {
  const theme = useTheme()
  const dark = theme === 'dark' || (theme === 'system' && document.documentElement.classList.contains('dark'))
  return (
    <button
      onClick={() => setTheme(dark ? 'light' : 'dark')}
      className="grid size-11 shrink-0 place-items-center rounded-full bg-surface text-ink-2 shadow-xs ring-1 ring-line/80 transition hover:text-ink dark:ring-line"
      aria-label={dark ? 'Usar tema claro' : 'Usar tema escuro'}
    >
      {dark ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
    </button>
  )
}

export function AppShell() {
  const { user } = useAuth()
  const brand = useBrand()
  const location = useLocation()
  const [drawer, setDrawer] = useState(false)
  const [palette, setPalette] = useState(false)

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [location.pathname])

  if (!user) return null

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[288px_1fr]">
      <a href="#conteudo" className="sr-only z-50 rounded-full bg-surface px-4 py-2 focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Pular para o conteúdo
      </a>
      <aside
        className={cn(
          'no-print fixed inset-y-0 left-0 z-40 w-[300px] max-w-[86vw] lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-auto lg:max-w-none lg:py-3 lg:pl-3',
          drawer ? 'flex animate-drawer' : 'hidden',
        )}
      >
        <div className="relative flex w-full flex-col overflow-hidden rounded-r-[28px] border-line/70 bg-rail shadow-lg lg:rounded-[28px] lg:border lg:shadow-sm dark:border-line">
          <div className="border-b border-rail-line bg-rail-deep">
            <Identity />
          </div>
          <button
            className="absolute top-3 right-3 grid size-10 place-items-center rounded-full text-ink-2 hover:bg-surface-2 lg:hidden"
            onClick={() => setDrawer(false)}
            aria-label="Fechar menu"
          >
            <X className="size-5" />
          </button>
          <Navigation onNavigate={() => setDrawer(false)} />
          <RailAccount />
        </div>
      </aside>
      {drawer ? <button className="fixed inset-0 z-30 animate-fade bg-[#1f060c]/50 lg:hidden" aria-label="Fechar menu" onClick={() => setDrawer(false)} /> : null}

      <div className="min-w-0">
        <header className="no-print sticky top-0 z-20 bg-bg/90 backdrop-blur-md">
          <div className="mx-auto flex h-[72px] w-full max-w-[1240px] items-center gap-2.5 px-4 lg:px-8">
            <button
              className="grid size-11 shrink-0 place-items-center rounded-full bg-surface text-ink shadow-xs ring-1 ring-line/80 lg:hidden dark:ring-line"
              onClick={() => setDrawer(true)}
              aria-label="Abrir menu"
              aria-expanded={drawer}
            >
              <Menu className="size-5" />
            </button>
            <Link to="/" className="flex min-w-0 items-center gap-2.5 lg:hidden" aria-label="Início">
              <ParishMark logo={brand.data?.parishLogo} name={brand.data?.parishName} size={36} />
              <span className="hidden truncate font-display text-[14px] text-ink min-[420px]:block">{brand.data?.parishName ?? 'Coroinhas'}</span>
            </Link>
            <button
              onClick={() => setPalette(true)}
              className="ml-auto flex h-11 shrink-0 items-center gap-3 rounded-full bg-surface pr-2 pl-4 text-[15px] text-muted shadow-xs ring-1 ring-line/80 transition hover:text-ink-2 hover:ring-line-strong max-lg:size-11 max-lg:justify-center max-lg:p-0 lg:ml-0 lg:w-full lg:max-w-[440px] dark:ring-line"
              aria-label="Buscar"
            >
              <Search className="size-[18px] shrink-0" />
              <span className="flex-1 text-left max-lg:hidden">Buscar coroinha, escala ou página</span>
              <kbd className="rounded-full bg-surface-2 px-2.5 py-1 font-sans text-[11px] font-semibold tracking-wide text-muted max-lg:hidden">Ctrl K</kbd>
            </button>
            <div className="hidden flex-1 lg:block" />
            <ThemeToggle />
            <div className="lg:hidden">
              <AccountMenu
                trigger={
                  <button className="grid size-11 place-items-center rounded-full" aria-label="Menu da conta">
                    <Avatar name={user.name} className="size-10 ring-2 ring-accent/70" />
                  </button>
                }
              />
            </div>
          </div>
        </header>
        <main id="conteudo" key={location.pathname} className="mx-auto w-full max-w-[1240px] animate-rise px-4 pt-4 pb-20 lg:px-8 lg:pt-6">
          <Outlet />
        </main>
      </div>
      <CommandPalette open={palette} onOpenChange={setPalette} />
      <TarcisioCompanion />
    </div>
  )
}

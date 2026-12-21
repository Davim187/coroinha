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
import { LiturgicalPattern } from './liturgical-pattern'
import { navigation } from './navigation'
import { ParishMark } from './parish-mark'
import { TarcisioCompanion } from './tarcisio/companion'
import { Avatar } from './ui/avatar'
import { DropdownContent, DropdownItem, DropdownLabel, DropdownMenu, DropdownSeparator, DropdownTrigger } from './ui/menu'

/** Painel de azulejos com a logo por cima e o nome da paróquia no topo do menu. */
function Identity() {
  const brand = useBrand()
  const name = brand.data?.parishName
  return (
    <Link to="/" className="block outline-offset-[-4px]">
      <LiturgicalPattern className="h-24" size={48} />
      <span className="relative -mt-8 flex flex-col items-start px-5 pb-4">
        <ParishMark logo={brand.data?.parishLogo} name={name} size={60} />
        <span className="mt-3 line-clamp-2 font-display text-[19px] leading-[1.2] text-white">{name ?? 'Coroinhas'}</span>
      </span>
    </Link>
  )
}

function Navigation({ onNavigate }: { onNavigate: () => void }) {
  const can = useCan()
  return (
    <nav aria-label="Principal" className="flex-1 overflow-y-auto px-2.5 pb-4 [scrollbar-width:none]">
      {navigation.map((group, index) => {
        const items = group.items.filter((item) => !item.permission || can(item.permission))
        if (!items.length) return null
        return (
          <div key={group.label ?? index}>
            {group.label ? <p className="px-3 pt-4 pb-1.5 text-sm text-rail-muted">{group.label}</p> : null}
            <ul className="space-y-0.5">
              {items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'flex h-10 items-center gap-3 rounded-field px-3 text-base transition-colors duration-150 max-lg:h-11',
                        isActive ? 'bg-white font-bold text-[#132a66]' : 'font-medium text-rail-ink hover:bg-rail-hover hover:text-white',
                      )
                    }
                  >
                    <item.icon className="size-5 shrink-0" strokeWidth={1.75} />
                    {item.label}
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
          <p className="truncate text-sm text-muted">{user.email}</p>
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
            {theme === option.value ? <Check className="ml-auto !text-link" /> : null}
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
    <div className="border-t border-rail-line p-2.5">
      <AccountMenu
        align="start"
        side="top"
        trigger={
          <button className="flex w-full items-center gap-3 rounded-field p-2 text-left transition-colors hover:bg-rail-hover" aria-label="Menu da conta">
            <Avatar name={user.name} className="bg-white text-[#1f479f]" />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[15px] font-semibold text-white">{user.name}</span>
              <span className="block truncate text-sm text-rail-muted">{USER_ROLE_LABELS[user.role]}</span>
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
      className="grid size-11 shrink-0 place-items-center rounded-field text-rail-ink transition-colors hover:bg-rail-hover hover:text-white lg:text-ink-2 lg:hover:bg-surface-3/70 lg:hover:text-ink"
      aria-label={dark ? 'Usar tema claro' : 'Usar tema escuro'}
    >
      {dark ? <Sun className="size-5" /> : <Moon className="size-5" />}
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
    <div className="min-h-dvh lg:grid lg:grid-cols-[var(--rail-width)_1fr]">
      <a href="#conteudo" className="sr-only z-50 rounded-field bg-surface px-4 py-2 focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Pular para o conteúdo
      </a>
      <aside
        className={cn(
          'no-print fixed inset-y-0 left-0 z-40 w-[290px] max-w-[86vw] flex-col bg-rail lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-auto lg:max-w-none',
          drawer ? 'flex animate-drawer shadow-dialog' : 'hidden',
        )}
      >
        <Identity />
        <button
          className="absolute top-3 right-3 grid size-10 place-items-center rounded-field bg-rail text-white lg:hidden"
          onClick={() => setDrawer(false)}
          aria-label="Fechar menu"
        >
          <X className="size-5" />
        </button>
        <Navigation onNavigate={() => setDrawer(false)} />
        <RailAccount />
      </aside>
      {drawer ? <button className="fixed inset-0 z-30 animate-fade bg-overlay lg:hidden" aria-label="Fechar menu" onClick={() => setDrawer(false)} /> : null}

      <div className="min-w-0">
        <header className="no-print sticky top-0 z-20 bg-rail lg:bg-bg">
          <div className="mx-auto flex h-14 w-full max-w-[1240px] items-center gap-1 px-2 lg:h-[72px] lg:gap-3 lg:px-8">
            <button
              className="grid size-11 shrink-0 place-items-center rounded-field text-white transition-colors hover:bg-rail-hover lg:hidden"
              onClick={() => setDrawer(true)}
              aria-label="Abrir menu"
              aria-expanded={drawer}
            >
              <Menu className="size-6" />
            </button>
            <Link to="/" className="flex min-w-0 flex-1 items-center gap-2.5 rounded-field px-1 lg:hidden" aria-label="Início">
              <ParishMark logo={brand.data?.parishLogo} name={brand.data?.parishName} size={32} />
              <span className="line-clamp-2 font-display text-[16px] leading-tight text-white">{brand.data?.parishName ?? 'Coroinhas'}</span>
            </Link>
            <button
              onClick={() => setPalette(true)}
              className="flex h-11 shrink-0 items-center gap-2.5 rounded-field text-base text-muted transition-[border-color,color] max-lg:w-11 max-lg:justify-center max-lg:text-rail-ink lg:w-full lg:max-w-[440px] lg:border lg:border-line-strong lg:bg-surface lg:pr-2 lg:pl-3.5 lg:hover:border-link/50"
              aria-label="Buscar"
            >
              <Search className="size-5 shrink-0" />
              <span className="flex-1 text-left max-lg:hidden">Buscar coroinha, escala ou página</span>
              <kbd className="rounded-mark bg-surface-2 px-2 py-1 font-sans text-[13px] font-semibold text-muted max-lg:hidden">Ctrl K</kbd>
            </button>
            <div className="hidden flex-1 lg:block" />
            <div className="max-lg:hidden">
              <ThemeToggle />
            </div>
            <div className="lg:hidden">
              <AccountMenu
                trigger={
                  <button className="grid size-11 place-items-center rounded-field" aria-label="Menu da conta">
                    <Avatar name={user.name} className="size-8 bg-white text-[#1f479f]" />
                  </button>
                }
              />
            </div>
          </div>
        </header>
        <main id="conteudo" key={location.pathname} className="mx-auto w-full max-w-[1240px] animate-rise px-4 pt-5 pb-24 lg:px-8 lg:pt-4">
          <Outlet />
        </main>
      </div>
      <CommandPalette open={palette} onOpenChange={setPalette} />
      <TarcisioCompanion />
    </div>
  )
}

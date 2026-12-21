import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { lazy, StrictMode, Suspense, type ComponentType } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate, Outlet, RouterProvider } from 'react-router-dom'
import { Toaster } from 'sonner'
import { AppShell } from '@/components/shell'
import { DetailSkeleton } from '@/components/states'
import { AuthProvider, useAuth } from '@/features/auth'
import { applyTheme, useTheme } from '@/lib/theme'
import '@fontsource-variable/atkinson-hyperlegible-next'
import '@fontsource/young-serif'
import './index.css'

applyTheme()

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1, staleTime: 15_000 } },
})

/** Carrega uma página sob demanda a partir do nome exportado. */
function page<M extends Record<string, ComponentType>>(load: () => Promise<M>, name: keyof M) {
  const Component = lazy(async () => ({ default: (await load())[name] as ComponentType }))
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Component />
    </Suspense>
  )
}

const coroinhas = () => import('@/pages/coroinhas')
const escalas = () => import('@/pages/escalas')
const rifas = () => import('@/pages/rifas')
const arrecadacoes = () => import('@/pages/arrecadacoes')
const agenda = () => import('@/pages/agenda')
const formularios = () => import('@/pages/formularios')
const admin = () => import('@/pages/admin')
const home = () => import('@/pages/home')

function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <div className="size-8 animate-spin rounded-full border-2 border-line border-t-brand" aria-label="Carregando" />
    </div>
  )
}

function RequireAuth() {
  const { user, ready } = useAuth()
  if (!ready) return <Splash />
  if (!user) return <Navigate to="/login" replace />
  return <Outlet />
}

const router = createBrowserRouter([
  { path: '/login', element: page(home, 'LoginPage') },
  { path: '/f/:slug', element: page(formularios, 'PublicFormPage') },
  {
    element: <RequireAuth />,
    children: [
      { path: '/imprimir/escalas/:id', element: page(escalas, 'PrintScalePage') },
      {
        path: '/',
        element: <AppShell />,
        children: [
          { index: true, element: page(home, 'DashboardPage') },
          { path: 'conta', element: page(home, 'AccountPage') },
          { path: 'coroinhas', element: page(coroinhas, 'CoroinhasPage') },
          { path: 'coroinhas/novo', element: page(coroinhas, 'CoroinhaFormPage') },
          { path: 'coroinhas/nova', element: <Navigate to="/coroinhas/novo" replace /> },
          { path: 'coroinhas/:id', element: page(coroinhas, 'CoroinhaDetailPage') },
          { path: 'coroinhas/:id/editar', element: page(coroinhas, 'CoroinhaFormPage') },
          { path: 'escalas', element: page(escalas, 'ScalesPage') },
          { path: 'escalas/nova', element: page(escalas, 'CelebrationFormPage') },
          { path: 'escalas/repetir', element: page(escalas, 'RecurringPage') },
          { path: 'escalas/:id', element: page(escalas, 'ScaleBuilderPage') },
          { path: 'escalas/:id/editar', element: page(escalas, 'CelebrationFormPage') },
          { path: 'escalas/:id/presenca', element: page(escalas, 'AttendancePage') },
          { path: 'rifas', element: page(rifas, 'RafflesPage') },
          { path: 'rifas/nova', element: page(rifas, 'RaffleFormPage') },
          { path: 'rifas/:id', element: page(rifas, 'RaffleDetailPage') },
          { path: 'rifas/:id/editar', element: page(rifas, 'RaffleFormPage') },
          { path: 'arrecadacoes', element: page(arrecadacoes, 'FundraisingPage') },
          { path: 'arrecadacoes/nova', element: page(arrecadacoes, 'FundraisingFormPage') },
          { path: 'arrecadacoes/:id', element: page(arrecadacoes, 'FundraisingDetailPage') },
          { path: 'arrecadacoes/:id/editar', element: page(arrecadacoes, 'FundraisingFormPage') },
          { path: 'agenda', element: page(agenda, 'AgendaPage') },
          { path: 'agenda/nova', element: page(agenda, 'MeetingFormPage') },
          { path: 'agenda/:id', element: page(agenda, 'MeetingDetailPage') },
          { path: 'agenda/:id/editar', element: page(agenda, 'MeetingFormPage') },
          { path: 'agenda/:id/presenca', element: page(agenda, 'MeetingAttendancePage') },
          { path: 'formularios', element: page(formularios, 'FormsPage') },
          { path: 'formularios/novo', element: page(formularios, 'FormBuilderPage') },
          { path: 'formularios/:id', element: page(formularios, 'FormDetailPage') },
          { path: 'formularios/:id/editar', element: page(formularios, 'FormBuilderPage') },
          { path: 'relatorios', element: page(admin, 'ReportsPage') },
          { path: 'usuarios', element: page(admin, 'UsersPage') },
          { path: 'configuracoes', element: page(admin, 'SettingsPage') },
          { path: '*', element: page(home, 'NotFoundPage') },
        ],
      },
    ],
  },
])

function ThemedToaster() {
  const theme = useTheme()
  return <Toaster position="bottom-right" theme={theme} closeButton toastOptions={{ className: 'toast' }} />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
        <ThemedToaster />
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
)

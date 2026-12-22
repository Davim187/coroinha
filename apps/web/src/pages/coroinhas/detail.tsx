import { ROLE_LABELS, type CoroinhaDetail } from '@coroinha/contracts'
import { useQuery } from '@tanstack/react-query'
import { Archive, ArchiveRestore, Cake, MoreHorizontal, Pencil, Phone, ShieldUser } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Can } from '@/components/access'
import { ChapelTag, useChapels } from '@/components/community'
import { ConfirmDialog, useConfirm } from '@/components/confirm'
import { DescriptionList, List, ListRow, MetaItem, Figures } from '@/components/data'
import { PageHeader } from '@/components/layout'
import { DetailSkeleton, EmptyState, QueryBoundary } from '@/components/states'
import { StatusBadge } from '@/components/status'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { DropdownContent, DropdownItem, DropdownMenu, DropdownTrigger } from '@/components/ui/menu'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { api } from '@/lib/api'
import { ageFrom, formatDate, formatDateShort, formatMoney, formatPhone } from '@/lib/format'
import { json, useAction } from '@/lib/mutation'

export function CoroinhaDetailPage() {
  const { id } = useParams()
  const query = useQuery({ queryKey: ['coroinha', id], queryFn: () => api<CoroinhaDetail>(`/api/coroinhas/${id}`) })
  return (
    <QueryBoundary query={query} skeleton={<DetailSkeleton />}>
      {query.data ? <Detail person={query.data} /> : null}
    </QueryBoundary>
  )
}

function History({ empty, children }: { empty: string; children: ReactNode[] }) {
  if (children.length === 0) return <EmptyState compact title={empty} />
  return <List>{children}</List>
}

function Detail({ person }: { person: CoroinhaDetail }) {
  const archived = Boolean(person.archivedAt)
  const chapels = useChapels()
  const confirm = useConfirm()
  const toggle = useAction(() => api(`/api/coroinhas/${person.id}/${archived ? 'restore' : 'archive'}`, json('POST')), {
    success: archived ? 'Cadastro restaurado.' : 'Cadastro arquivado. O histórico foi mantido.',
    invalidate: [['coroinha', person.id], ['coroinhas'], ['dashboard']],
  })
  const { scales, attendance, fundraising, raffles } = person.history
  const present = attendance.filter((item) => item.status === 'PRESENT' || item.status === 'LATE').length
  const rate = attendance.length ? Math.round((present / attendance.length) * 100) : null
  const lastServed = scales.find((item) => item.date <= new Date().toISOString().slice(0, 10))

  return (
    <div>
      <PageHeader
        back={{ to: '/coroinhas', label: 'Coroinhas' }}
        title={
          <span className="flex items-center gap-4">
            <Avatar name={person.fullName} className="size-14 rounded-tile text-lg" />
            <span className="min-w-0">{person.fullName}</span>
          </span>
        }
        meta={
          <>
            {archived ? <Badge>Arquivado</Badge> : <StatusBadge kind="person" value={person.status} />}
            <ChapelTag chapel={person.chapel} matriz={Boolean(chapels.data?.length)} />
            {person.birthDate ? <MetaItem icon={Cake}>{ageFrom(person.birthDate)} anos</MetaItem> : null}
            {person.joinedAt ? <MetaItem icon={ShieldUser}>Na pastoral desde {formatDate(person.joinedAt)}</MetaItem> : null}
          </>
        }
        actions={
          <Can permission="coroinhas.write">
            {!archived ? (
              <Button variant="outline" asChild>
                <Link to={`/coroinhas/${person.id}/editar`}>
                  <Pencil />
                  Editar
                </Link>
              </Button>
            ) : null}
            {archived ? (
              <Button onClick={confirm.ask}>
                <ArchiveRestore />
                Restaurar
              </Button>
            ) : (
              <DropdownMenu>
                <DropdownTrigger asChild>
                  <Button variant="outline" size="icon" aria-label="Mais ações">
                    <MoreHorizontal />
                  </Button>
                </DropdownTrigger>
                <DropdownContent>
                  <DropdownItem icon={<Archive />} danger onSelect={confirm.ask}>
                    Arquivar cadastro
                  </DropdownItem>
                </DropdownContent>
              </DropdownMenu>
            )}
          </Can>
        }
      />

      <Figures
        className="mb-6"
        items={[
          { label: 'Escalas', value: scales.length, hint: lastServed ? `Última: ${formatDateShort(lastServed.date)}` : 'Ainda não serviu' },
          { label: 'Presença', value: rate === null ? '—' : `${rate}%`, hint: `${present} de ${attendance.length} registros`, tone: rate !== null && rate < 70 ? 'warning' : undefined },
          { label: 'Arrecadações', value: fundraising.length, hint: 'campanhas em que participou' },
          { label: 'Cartelas de rifa', value: raffles.reduce((sum, item) => sum + item.quantity, 0), hint: `${raffles.length} ${raffles.length === 1 ? 'rifa' : 'rifas'}` },
        ]}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[320px_1fr]">
        <Card className="h-fit">
          <CardHeader title="Contato e observações" />
          <div className="px-5 pb-5">
            <DescriptionList
              className="sm:grid-cols-1"
              items={[
                { label: 'Nascimento', value: person.birthDate ? formatDate(person.birthDate) : 'Não informado' },
                { label: 'Telefone', value: person.phone ? <PhoneLink value={person.phone} /> : '—' },
                { label: 'Responsável', value: person.guardianName ?? '—' },
                { label: 'Telefone do responsável', value: person.guardianPhone ? <PhoneLink value={person.guardianPhone} /> : '—' },
                { label: 'Observações', value: person.notes ?? '—' },
              ]}
            />
          </div>
        </Card>

        <Tabs defaultValue="escalas">
          <TabsList className="mb-4">
            <TabsTrigger value="escalas" count={scales.length}>Escalas</TabsTrigger>
            <TabsTrigger value="presencas" count={attendance.length}>Presenças</TabsTrigger>
            <TabsTrigger value="arrecadacoes" count={fundraising.length}>Arrecadações</TabsTrigger>
            <TabsTrigger value="rifas" count={raffles.length}>Rifas</TabsTrigger>
          </TabsList>
          <TabsContent value="escalas">
            <History empty="Ainda não foi escalado.">
              {scales.map((item) => (
                <ListRow
                  key={`${item.celebrationId}-${item.role}`}
                  to={`/escalas/${item.celebrationId}`}
                  title={item.title}
                  subtitle={`${formatDateShort(item.date)} às ${item.time}, ${ROLE_LABELS[item.role]}`}
                  trailing={<StatusBadge kind="scale" value={item.status} />}
                />
              ))}
            </History>
          </TabsContent>
          <TabsContent value="presencas">
            <History empty="Nenhuma presença registrada.">
              {attendance.map((item) => (
                <ListRow
                  key={`${item.celebrationId}-${item.date}`}
                  to={`/escalas/${item.celebrationId}`}
                  title={item.title}
                  subtitle={formatDateShort(item.date)}
                  trailing={<StatusBadge kind="attendance" value={item.status} />}
                />
              ))}
            </History>
          </TabsContent>
          <TabsContent value="arrecadacoes">
            <History empty="Não participou de arrecadações.">
              {fundraising.map((item) => (
                <ListRow
                  key={item.campaignId}
                  to={`/arrecadacoes/${item.campaignId}`}
                  title={item.name}
                  subtitle={`Desde ${formatDate(item.date)}`}
                  trailing={<StatusBadge kind="fundraising" value={item.status} />}
                />
              ))}
            </History>
          </TabsContent>
          <TabsContent value="rifas">
            <History empty="Não recebeu cartelas de rifa.">
              {raffles.map((item) => (
                <ListRow
                  key={item.campaignId}
                  to={`/rifas/${item.campaignId}`}
                  title={item.campaignName}
                  subtitle={item.quantity ? `${item.ranges}, ${item.quantity} cartelas, ${formatMoney(item.amountTotal)}` : 'Ainda não recebeu as cartelas'}
                  trailing={
                    <Badge tone={item.lost ? 'danger' : item.settled ? 'success' : item.quantity ? 'warning' : 'neutral'} dot>
                      {item.lost ? 'Perdeu' : item.settled ? 'Prestou contas' : item.quantity ? 'Falta prestar' : 'Sem cartelas'}
                    </Badge>
                  }
                />
              ))}
            </History>
          </TabsContent>
        </Tabs>
      </div>

      <ConfirmDialog
        open={confirm.open}
        onOpenChange={confirm.setOpen}
        title={archived ? 'Restaurar cadastro?' : 'Arquivar cadastro?'}
        description={
          archived
            ? `${person.fullName} volta às listas e pode ser escalado de novo.`
            : `${person.fullName} sai das listas e das escalas. Escalas, presenças, rifas e arrecadações continuam no histórico.`
        }
        confirmLabel={archived ? 'Restaurar' : 'Arquivar'}
        danger={!archived}
        pending={toggle.isPending}
        onConfirm={() => toggle.mutateAsync()}
      />
    </div>
  )
}

function PhoneLink({ value }: { value: string }) {
  return (
    <a href={`tel:${value.replace(/\D/g, '')}`} className="tabular inline-flex items-center gap-1.5 text-ink underline-offset-4 hover:underline">
      <Phone className="size-3.5 text-muted" />
      {formatPhone(value)}
    </a>
  )
}

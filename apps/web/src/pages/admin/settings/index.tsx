import { RequirePermission } from '@/components/access'
import { PageHeader } from '@/components/layout'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Activity } from './activity'
import { ChapelSettings } from './chapels'
import { GeneralSettings } from './general'
import { MessageSettings } from './messages'

export function SettingsPage() {
  return (
    <RequirePermission permission="admin">
      <div className="mx-auto max-w-4xl">
        <PageHeader title="Configurações" />
        <Tabs defaultValue="geral">
          <TabsList className="mb-7">
            <TabsTrigger value="geral">Geral</TabsTrigger>
            <TabsTrigger value="capelas">Capelas</TabsTrigger>
            <TabsTrigger value="mensagens">Mensagens no WhatsApp</TabsTrigger>
            <TabsTrigger value="atividades">Atividades</TabsTrigger>
          </TabsList>
          <TabsContent value="geral">
            <GeneralSettings />
          </TabsContent>
          <TabsContent value="capelas">
            <ChapelSettings />
          </TabsContent>
          <TabsContent value="mensagens">
            <MessageSettings />
          </TabsContent>
          <TabsContent value="atividades">
            <Activity />
          </TabsContent>
        </Tabs>
      </div>
    </RequirePermission>
  )
}

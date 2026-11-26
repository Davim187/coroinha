import { expect, test } from '@playwright/test'

test('coordenador entra, cadastra um coroinha e cria uma escala', async ({ page }) => {
  const email = process.env.E2E_EMAIL ?? 'admin@paroquia.local'
  const password = process.env.E2E_PASSWORD ?? 'Coroinhas2026'
  await page.goto('/login')
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill(password)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('heading', { name: /Bom dia|Boa tarde|Boa noite/ })).toBeVisible()

  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Coroinhas' }).click()
  await page.getByRole('link', { name: 'Cadastrar coroinha' }).first().click()
  const name = `Coroinha E2E ${Date.now()}`
  await page.getByLabel('Nome completo').fill(name)
  await page.getByLabel('Data de nascimento').fill('2014-04-12')
  await page.getByLabel('Data de entrada').fill('2025-01-15')
  await page.getByRole('button', { name: 'Cadastrar', exact: true }).click()
  await expect(page.getByRole('heading', { name })).toBeVisible()

  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Escalas' }).click()
  await page.getByRole('link', { name: 'Nova celebração' }).first().click()
  await page.getByLabel('Nome ou tipo').fill('Missa de teste')
  await page.getByLabel('Data', { exact: true }).fill('2026-12-08')
  await page.getByLabel('Horário').fill('19:00')
  await page.getByRole('button', { name: 'Criar e montar a escala' }).click()
  await expect(page.getByText('Cruciferário')).toBeVisible()
  await expect(page.getByText('Naveteiro')).toBeVisible()
})

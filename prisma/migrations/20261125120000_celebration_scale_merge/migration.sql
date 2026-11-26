-- Refatoração do schema.
--
-- 1. A escala deixa de ser uma tabela 1:1 separada da celebração. Situação, datas de
--    publicação e conclusão, origem da duplicação e funções disponíveis passam para
--    "Celebration". As funções disponíveis viram um array em vez de oito linhas em
--    "ScaleRoleSetting".
-- 2. "ScaleAssignment" passa a apontar direto para a celebração.
-- 3. A rifa deixa de repetir no cabeçalho os dados do primeiro lote. Divisão, numeração
--    e total vêm sempre de "RaffleBatch".
-- 4. Índices para consultas frequentes.
--
-- Nenhum dado é descartado: tudo o que sai de uma tabela é copiado antes para a nova
-- coluna. A migração aborta se encontrar inconsistência que impeça a cópia fiel.

-- Verificações prévias ----------------------------------------------------------------

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "Celebration" c
    WHERE NOT EXISTS (SELECT 1 FROM "Scale" s WHERE s."celebrationId" = c."id")
  ) THEN
    RAISE NOTICE 'Há celebrações sem escala. Elas receberão a situação DRAFT e as oito funções.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM "RaffleCampaign" r
    LEFT JOIN (
      SELECT "campaignId", SUM("blockCount") * 10 AS total
      FROM "RaffleBatch"
      GROUP BY "campaignId"
    ) b ON b."campaignId" = r."id"
    WHERE COALESCE(b.total, 0) <> r."totalNumbers"
  ) THEN
    RAISE EXCEPTION 'Há rifas cujo total de números difere da soma dos lotes. Corrija antes de migrar.';
  END IF;
END $$;

-- 1. Celebração absorve a escala -------------------------------------------------------

ALTER TABLE "Celebration"
  ADD COLUMN "status" "ScaleStatus" NOT NULL DEFAULT 'DRAFT',
  ADD COLUMN "enabledRoles" "LiturgicalRole"[] NOT NULL DEFAULT ARRAY[
    'CRUCIFERARIO', 'LIBRIFERO', 'CREDENCIA', 'OBJETOS',
    'CEROFERARIO_1', 'CEROFERARIO_2', 'TURIFERARIO', 'NAVETEIRO'
  ]::"LiturgicalRole"[],
  ADD COLUMN "duplicatedFromId" TEXT,
  ADD COLUMN "publishedAt" TIMESTAMP(3),
  ADD COLUMN "completedAt" TIMESTAMP(3);

UPDATE "Celebration" AS c
SET
  "status" = s."status",
  "publishedAt" = s."publishedAt",
  "completedAt" = s."completedAt",
  "duplicatedFromId" = origin."celebrationId",
  "enabledRoles" = COALESCE(
    (
      SELECT array_agg(r."role" ORDER BY r."role")
      FROM "ScaleRoleSetting" r
      WHERE r."scaleId" = s."id" AND r."enabled"
    ),
    ARRAY[]::"LiturgicalRole"[]
  )
FROM "Scale" AS s
LEFT JOIN "Scale" AS origin ON origin."id" = s."duplicatedFromId"
WHERE s."celebrationId" = c."id";

CREATE INDEX "Celebration_status_idx" ON "Celebration"("status");

-- 2. Funções escaladas apontam para a celebração ---------------------------------------

ALTER TABLE "ScaleAssignment" ADD COLUMN "celebrationId" TEXT;

UPDATE "ScaleAssignment" AS a
SET "celebrationId" = s."celebrationId"
FROM "Scale" AS s
WHERE s."id" = a."scaleId";

ALTER TABLE "ScaleAssignment" ALTER COLUMN "celebrationId" SET NOT NULL;

ALTER TABLE "ScaleAssignment" DROP CONSTRAINT "ScaleAssignment_scaleId_fkey";
DROP INDEX "ScaleAssignment_scaleId_role_key";
ALTER TABLE "ScaleAssignment" DROP COLUMN "scaleId";

CREATE UNIQUE INDEX "ScaleAssignment_celebrationId_role_key" ON "ScaleAssignment"("celebrationId", "role");

ALTER TABLE "ScaleAssignment"
  ADD CONSTRAINT "ScaleAssignment_celebrationId_fkey"
  FOREIGN KEY ("celebrationId") REFERENCES "Celebration"("id") ON DELETE CASCADE ON UPDATE CASCADE;

DROP TABLE "ScaleRoleSetting";
DROP TABLE "Scale";

-- 3. Rifa sem dados repetidos do primeiro lote -----------------------------------------

ALTER TABLE "RaffleCampaign"
  DROP CONSTRAINT IF EXISTS "RaffleCampaign_block_split_check",
  DROP CONSTRAINT IF EXISTS "RaffleCampaign_first_number_check",
  DROP CONSTRAINT IF EXISTS "RaffleCampaign_first_block_check",
  DROP CONSTRAINT IF EXISTS "RaffleCampaign_numbers_check";

ALTER TABLE "RaffleCampaign"
  DROP COLUMN "blockCount",
  DROP COLUMN "miniBlockSize",
  DROP COLUMN "firstNumber",
  DROP COLUMN "firstBlock",
  DROP COLUMN "totalNumbers";

ALTER TABLE "RaffleCampaign" ADD CONSTRAINT "RaffleCampaign_unit_price_check" CHECK ("unitPrice" > 0);

-- 4. Índices ---------------------------------------------------------------------------

CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");
CREATE INDEX "FinancialTransaction_coroinhaId_idx" ON "FinancialTransaction"("coroinhaId");
CREATE INDEX "AuditLog_userId_idx" ON "AuditLog"("userId");

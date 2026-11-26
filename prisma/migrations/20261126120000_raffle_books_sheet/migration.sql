-- Rifa no formato da planilha da coordenação.
--
-- A rifa passa a ter blocos físicos (RaffleBook) de N cartelas, participantes que
-- recebem faixas livres de cartelas (RaffleRange) e prestam contas em Pix e espécie,
-- e a entrega de cada bloco ao tesoureiro. O modelo anterior de miniblocos é removido.
--
-- Também torna opcionais o nascimento e a entrada do coroinha, para cadastros
-- importados sem essas datas.
--
-- Segurança: só roda se não houver nenhuma rifa cadastrada, porque as tabelas
-- antigas de miniblocos são descartadas.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "RaffleCampaign") THEN
    RAISE EXCEPTION 'Há rifas cadastradas. Exporte e remova antes de aplicar esta migração.';
  END IF;
END $$;

-- DropForeignKey
ALTER TABLE "RaffleBatch" DROP CONSTRAINT "RaffleBatch_campaignId_fkey";

-- DropForeignKey
ALTER TABLE "RaffleBlock" DROP CONSTRAINT "RaffleBlock_batchId_fkey";

-- DropForeignKey
ALTER TABLE "RaffleBlock" DROP CONSTRAINT "RaffleBlock_campaignId_fkey";

-- DropForeignKey
ALTER TABLE "RaffleBlock" DROP CONSTRAINT "RaffleBlock_coroinhaId_fkey";

-- DropForeignKey
ALTER TABLE "RaffleBlockEvent" DROP CONSTRAINT "RaffleBlockEvent_blockId_fkey";

-- DropForeignKey
ALTER TABLE "RaffleBlockEvent" DROP CONSTRAINT "RaffleBlockEvent_userId_fkey";

-- AlterTable
ALTER TABLE "Coroinha" ALTER COLUMN "birthDate" DROP NOT NULL,
ALTER COLUMN "joinedAt" DROP NOT NULL;

-- AlterTable
ALTER TABLE "RaffleCampaign" ADD COLUMN     "blockSize" INTEGER NOT NULL DEFAULT 20,
ADD COLUMN     "treasurerName" TEXT,
ALTER COLUMN "startsAt" DROP NOT NULL,
ALTER COLUMN "endsAt" DROP NOT NULL;

-- DropTable
DROP TABLE "RaffleBatch";

-- DropTable
DROP TABLE "RaffleBlock";

-- DropTable
DROP TABLE "RaffleBlockEvent";

-- DropEnum
DROP TYPE "RaffleBlockStatus";

-- CreateTable
CREATE TABLE "RaffleBook" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "firstNumber" INTEGER NOT NULL,
    "lastNumber" INTEGER NOT NULL,
    "delivered" BOOLEAN NOT NULL DEFAULT false,
    "deliveredAt" DATE,
    "deliveredNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RaffleBook_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RaffleParticipant" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "coroinhaId" TEXT,
    "name" TEXT NOT NULL,
    "dueDate" DATE,
    "settled" BOOLEAN NOT NULL DEFAULT false,
    "lost" BOOLEAN NOT NULL DEFAULT false,
    "amountPix" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "amountCash" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RaffleParticipant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RaffleRange" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "participantId" TEXT NOT NULL,
    "startNumber" INTEGER NOT NULL,
    "endNumber" INTEGER NOT NULL,

    CONSTRAINT "RaffleRange_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RaffleEvent" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RaffleEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RaffleBook_campaignId_number_key" ON "RaffleBook"("campaignId", "number");

-- CreateIndex
CREATE INDEX "RaffleParticipant_campaignId_idx" ON "RaffleParticipant"("campaignId");

-- CreateIndex
CREATE INDEX "RaffleParticipant_coroinhaId_idx" ON "RaffleParticipant"("coroinhaId");

-- CreateIndex
CREATE UNIQUE INDEX "RaffleParticipant_campaignId_coroinhaId_key" ON "RaffleParticipant"("campaignId", "coroinhaId");

-- CreateIndex
CREATE INDEX "RaffleRange_campaignId_startNumber_idx" ON "RaffleRange"("campaignId", "startNumber");

-- CreateIndex
CREATE INDEX "RaffleRange_participantId_idx" ON "RaffleRange"("participantId");

-- CreateIndex
CREATE INDEX "RaffleEvent_campaignId_createdAt_idx" ON "RaffleEvent"("campaignId", "createdAt");

-- AddForeignKey
ALTER TABLE "RaffleBook" ADD CONSTRAINT "RaffleBook_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "RaffleCampaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RaffleParticipant" ADD CONSTRAINT "RaffleParticipant_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "RaffleCampaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RaffleParticipant" ADD CONSTRAINT "RaffleParticipant_coroinhaId_fkey" FOREIGN KEY ("coroinhaId") REFERENCES "Coroinha"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RaffleRange" ADD CONSTRAINT "RaffleRange_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "RaffleCampaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RaffleRange" ADD CONSTRAINT "RaffleRange_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "RaffleParticipant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RaffleEvent" ADD CONSTRAINT "RaffleEvent_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "RaffleCampaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RaffleEvent" ADD CONSTRAINT "RaffleEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Consistência ------------------------------------------------------------------

ALTER TABLE "RaffleCampaign" ADD CONSTRAINT "RaffleCampaign_block_size_check" CHECK ("blockSize" > 0);
ALTER TABLE "RaffleBook" ADD CONSTRAINT "RaffleBook_numbers_check" CHECK ("number" > 0 AND "firstNumber" > 0 AND "lastNumber" >= "firstNumber");
ALTER TABLE "RaffleRange" ADD CONSTRAINT "RaffleRange_numbers_check" CHECK ("startNumber" > 0 AND "endNumber" >= "startNumber");
ALTER TABLE "RaffleParticipant" ADD CONSTRAINT "RaffleParticipant_amounts_check" CHECK ("amountPix" >= 0 AND "amountCash" >= 0);

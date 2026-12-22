-- AlterTable
ALTER TABLE "FormResponse" ADD COLUMN "coroinhaId" TEXT;

-- CreateIndex
CREATE INDEX "FormResponse_coroinhaId_idx" ON "FormResponse"("coroinhaId");

-- AddForeignKey
ALTER TABLE "FormResponse" ADD CONSTRAINT "FormResponse_coroinhaId_fkey" FOREIGN KEY ("coroinhaId") REFERENCES "Coroinha"("id") ON DELETE SET NULL ON UPDATE CASCADE;

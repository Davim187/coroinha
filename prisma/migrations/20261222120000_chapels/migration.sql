-- Capelas da paróquia. Coroinhas e celebrações sem capela continuam sendo da Matriz.
CREATE TABLE "Chapel" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "Chapel_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Chapel_name_key" ON "Chapel"("name");

ALTER TABLE "Coroinha" ADD COLUMN "chapelId" TEXT;
ALTER TABLE "Celebration" ADD COLUMN "chapelId" TEXT;

CREATE INDEX "Coroinha_chapelId_idx" ON "Coroinha"("chapelId");
CREATE INDEX "Celebration_chapelId_idx" ON "Celebration"("chapelId");

ALTER TABLE "Coroinha" ADD CONSTRAINT "Coroinha_chapelId_fkey" FOREIGN KEY ("chapelId") REFERENCES "Chapel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Celebration" ADD CONSTRAINT "Celebration_chapelId_fkey" FOREIGN KEY ("chapelId") REFERENCES "Chapel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Mensagens enviadas a um grupo do WhatsApp, começando pelos aniversariantes do dia.
ALTER TABLE "Setting"
  ADD COLUMN "whatsappGroupId" TEXT,
  ADD COLUMN "whatsappGroupName" TEXT,
  ADD COLUMN "birthdayEnabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "birthdayTime" TEXT NOT NULL DEFAULT '08:00',
  ADD COLUMN "birthdayTemplate" TEXT;

CREATE TABLE "GroupMessage" (
  "id" TEXT NOT NULL,
  "key" TEXT,
  "kind" TEXT NOT NULL,
  "groupId" TEXT NOT NULL,
  "text" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "GroupMessage_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "GroupMessage_key_key" ON "GroupMessage"("key");
CREATE INDEX "GroupMessage_createdAt_idx" ON "GroupMessage"("createdAt");

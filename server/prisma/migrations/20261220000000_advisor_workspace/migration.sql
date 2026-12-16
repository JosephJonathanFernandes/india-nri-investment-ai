-- Advisor workspace: advisor-client links and notes

-- CreateTable
CREATE TABLE "AdvisorClient" (
    "id" TEXT NOT NULL,
    "advisorUserId" TEXT NOT NULL,
    "clientUserId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdvisorClient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdvisorNote" (
    "id" TEXT NOT NULL,
    "linkId" TEXT NOT NULL,
    "advisorUserId" TEXT NOT NULL,
    "clientUserId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdvisorNote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AdvisorClient_advisorUserId_clientUserId_key" ON "AdvisorClient"("advisorUserId", "clientUserId");

-- CreateIndex
CREATE INDEX "AdvisorClient_advisorUserId_idx" ON "AdvisorClient"("advisorUserId");

-- CreateIndex
CREATE INDEX "AdvisorClient_clientUserId_idx" ON "AdvisorClient"("clientUserId");

-- CreateIndex
CREATE INDEX "AdvisorNote_linkId_idx" ON "AdvisorNote"("linkId");

-- AddForeignKey
ALTER TABLE "AdvisorClient" ADD CONSTRAINT "AdvisorClient_advisorUserId_fkey" FOREIGN KEY ("advisorUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdvisorClient" ADD CONSTRAINT "AdvisorClient_clientUserId_fkey" FOREIGN KEY ("clientUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdvisorNote" ADD CONSTRAINT "AdvisorNote_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "AdvisorClient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdvisorNote" ADD CONSTRAINT "AdvisorNote_advisorUserId_fkey" FOREIGN KEY ("advisorUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdvisorNote" ADD CONSTRAINT "AdvisorNote_clientUserId_fkey" FOREIGN KEY ("clientUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

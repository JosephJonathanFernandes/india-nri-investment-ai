-- Align EligibilityResult with the application store: add status column and
-- default reviewStatus so result creation succeeds on PostgreSQL.

-- AlterTable
ALTER TABLE "EligibilityResult" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'PUBLISHED';

-- AlterTable
ALTER TABLE "EligibilityResult" ALTER COLUMN "reviewStatus" SET DEFAULT 'VERIFIED';

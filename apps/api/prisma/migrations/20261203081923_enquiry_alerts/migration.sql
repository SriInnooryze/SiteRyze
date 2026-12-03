-- AlterTable
ALTER TABLE "Site" ADD COLUMN     "alertEmail" TEXT,
ADD COLUMN     "alertsEnabled" BOOLEAN NOT NULL DEFAULT true;

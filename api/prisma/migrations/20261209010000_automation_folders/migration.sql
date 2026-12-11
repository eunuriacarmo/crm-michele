-- AlterTable
ALTER TABLE "automation_rules" ADD COLUMN "folder" TEXT,
ADD COLUMN "labels" JSONB NOT NULL DEFAULT '[]';

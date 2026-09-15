-- AlterTable
ALTER TABLE "Attendance" ADD COLUMN "workedSeconds" INTEGER NOT NULL DEFAULT 0;

-- Backfill existing rows from their minute-rounded totals so prior days keep their worked time.
UPDATE "Attendance" SET "workedSeconds" = "durationMinutes" * 60 WHERE "durationMinutes" > 0;
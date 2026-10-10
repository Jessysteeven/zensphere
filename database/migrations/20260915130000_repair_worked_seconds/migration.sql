-- Repair: rows created before workedSeconds existed still carry only minute totals.
-- Reconstruct the exact-seconds accumulator from the minute-rounded totals.
UPDATE "Attendance" SET "workedSeconds" = "durationMinutes" * 60 WHERE "workedSeconds" = 0 AND "durationMinutes" > 0;
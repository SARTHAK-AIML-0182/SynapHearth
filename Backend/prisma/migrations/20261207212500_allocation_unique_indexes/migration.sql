-- Enforce at most ONE active allocation per bed and per resident at DB engine level
CREATE UNIQUE INDEX IF NOT EXISTS "PGRoomAllocation_active_bed_unique" ON "PGRoomAllocation"("bedId") WHERE "isActive" = true;
CREATE UNIQUE INDEX IF NOT EXISTS "PGRoomAllocation_active_resident_unique" ON "PGRoomAllocation"("residentId") WHERE "isActive" = true;

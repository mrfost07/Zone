-- Moderation: add `role` on User so we can authorize moderator-only routes,
-- and `hiddenAt` on Pin for soft-hiding without deletion.
ALTER TABLE "User" ADD COLUMN "role" TEXT NOT NULL DEFAULT 'user';
CREATE INDEX "User_role_idx" ON "User" ("role");

ALTER TABLE "Pin" ADD COLUMN "hiddenAt" TIMESTAMP(3);
CREATE INDEX "Pin_hiddenAt_idx" ON "Pin" ("hiddenAt");

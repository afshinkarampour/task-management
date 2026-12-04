/*
  Warnings:

  - You are about to drop the column `revokAt` on the `RefreshSession` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "RefreshSession" DROP COLUMN "revokAt",
ADD COLUMN     "revokedAt" TIMESTAMP(3);

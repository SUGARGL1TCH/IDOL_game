-- AlterTable
ALTER TABLE "Member" ADD COLUMN "outfitId" TEXT NOT NULL DEFAULT 'BASIC';

-- CreateTable
CREATE TABLE "CompanyOutfit" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT NOT NULL,
    "outfitId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompanyOutfit_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "CompanyOutfit_companyId_idx" ON "CompanyOutfit"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "CompanyOutfit_companyId_outfitId_key" ON "CompanyOutfit"("companyId", "outfitId");

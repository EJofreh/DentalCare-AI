-- AlterTable
ALTER TABLE "Organization" ADD COLUMN     "appName" TEXT NOT NULL DEFAULT 'DentalCare AI',
ADD COLUMN     "clinicName" TEXT,
ADD COLUMN     "printFooter" TEXT;

-- Link each greentagging assignment to the work order opened for that field return.
ALTER TABLE "GreenTagAssignment" ADD COLUMN "workOrderId" TEXT;

CREATE UNIQUE INDEX "GreenTagAssignment_workOrderId_key" ON "GreenTagAssignment"("workOrderId");

ALTER TABLE "GreenTagAssignment" ADD CONSTRAINT "GreenTagAssignment_workOrderId_fkey" FOREIGN KEY ("workOrderId") REFERENCES "WorkOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

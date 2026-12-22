-- Who closed a work order, so completion can be tracked.
ALTER TABLE "WorkOrder" ADD COLUMN "completedById" TEXT;

ALTER TABLE "WorkOrder" ADD CONSTRAINT "WorkOrder_completedById_fkey" FOREIGN KEY ("completedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "WorkOrder_completedById_idx" ON "WorkOrder"("completedById");

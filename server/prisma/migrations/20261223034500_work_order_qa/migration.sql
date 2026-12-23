ALTER TABLE "WorkOrder" ADD COLUMN "operatorComment" TEXT;
ALTER TABLE "WorkOrder" ADD COLUMN "operatorCommentAt" TIMESTAMP(3);
ALTER TABLE "WorkOrder" ADD COLUMN "operatorCommentById" TEXT;
ALTER TABLE "WorkOrder" ADD COLUMN "qaSubmittedAt" TIMESTAMP(3);
ALTER TABLE "WorkOrder" ADD COLUMN "qaSignedOffAt" TIMESTAMP(3);
ALTER TABLE "WorkOrder" ADD COLUMN "qaSignedOffById" TEXT;
ALTER TABLE "WorkOrder" ADD COLUMN "qaNote" TEXT;

ALTER TABLE "WorkOrder" ADD CONSTRAINT "WorkOrder_operatorCommentById_fkey" FOREIGN KEY ("operatorCommentById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "WorkOrder" ADD CONSTRAINT "WorkOrder_qaSignedOffById_fkey" FOREIGN KEY ("qaSignedOffById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "WorkOrder_operatorCommentById_idx" ON "WorkOrder"("operatorCommentById");
CREATE INDEX "WorkOrder_qaSignedOffById_idx" ON "WorkOrder"("qaSignedOffById");

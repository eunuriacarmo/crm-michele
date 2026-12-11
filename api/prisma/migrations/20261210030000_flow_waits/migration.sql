CREATE TABLE "flow_waits" (
    "id" TEXT NOT NULL,
    "rule_id" TEXT NOT NULL,
    "lead_id" TEXT,
    "payload" JSONB NOT NULL,
    "next_index" INTEGER NOT NULL,
    "run_at" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "flow_waits_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "flow_waits_status_run_at_idx" ON "flow_waits"("status", "run_at");

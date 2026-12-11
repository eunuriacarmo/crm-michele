-- CreateTable
CREATE TABLE "inbound_webhooks" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'GENERIC',
    "token" TEXT NOT NULL,
    "pipeline_id" TEXT NOT NULL,
    "tags" JSONB NOT NULL DEFAULT '[]',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "received_count" INTEGER NOT NULL DEFAULT 0,
    "last_received_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inbound_webhooks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inbound_webhook_logs" (
    "id" TEXT NOT NULL,
    "webhook_id" TEXT NOT NULL,
    "event" TEXT,
    "status" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "result" TEXT,
    "error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inbound_webhook_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "inbound_webhooks_token_key" ON "inbound_webhooks"("token");

-- CreateIndex
CREATE INDEX "inbound_webhooks_organization_id_idx" ON "inbound_webhooks"("organization_id");

-- CreateIndex
CREATE INDEX "inbound_webhook_logs_webhook_id_created_at_idx" ON "inbound_webhook_logs"("webhook_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "inbound_webhook_logs" ADD CONSTRAINT "inbound_webhook_logs_webhook_id_fkey" FOREIGN KEY ("webhook_id") REFERENCES "inbound_webhooks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

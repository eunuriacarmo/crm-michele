-- Estrutura herdada do Data Crazy: pastas de funis, produtos, motivos de perda, grupo/descrição nas tags.
CREATE TABLE "pipeline_folders" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "pipeline_folders_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "pipeline_folders_organization_id_name_key" ON "pipeline_folders"("organization_id", "name");

ALTER TABLE "pipelines" ADD COLUMN "folder_id" TEXT;
ALTER TABLE "pipelines" ADD CONSTRAINT "pipelines_folder_id_fkey" FOREIGN KEY ("folder_id") REFERENCES "pipeline_folders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "tags" ADD COLUMN "group" TEXT;
ALTER TABLE "tags" ADD COLUMN "description" TEXT;

CREATE TABLE "products" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sku" TEXT,
    "price_cents" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "products_organization_id_name_key" ON "products"("organization_id", "name");

CREATE TABLE "lead_products" (
    "id" TEXT NOT NULL,
    "lead_id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "price_cents" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "lead_products_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "lead_products_lead_id_idx" ON "lead_products"("lead_id");
ALTER TABLE "lead_products" ADD CONSTRAINT "lead_products_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "lead_products" ADD CONSTRAINT "lead_products_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "loss_reasons" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "requires_note" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "loss_reasons_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "loss_reasons_organization_id_name_key" ON "loss_reasons"("organization_id", "name");

-- Automações novas passam a nascer desligadas.
ALTER TABLE "automation_rules" ALTER COLUMN "is_active" SET DEFAULT false;

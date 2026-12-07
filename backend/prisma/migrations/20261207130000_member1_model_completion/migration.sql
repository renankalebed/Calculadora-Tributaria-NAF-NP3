-- Complementa o modelo para os requisitos do Membro 1.
-- Não remove nem altera o conteúdo das três migrations históricas.

ALTER TABLE "profissoes"
  ADD COLUMN "codigo" TEXT,
  ADD COLUMN "utilizaFatorR" BOOLEAN NOT NULL DEFAULT false;

UPDATE "profissoes"
SET "codigo" = UPPER(REGEXP_REPLACE("slug", '[^a-zA-Z0-9]+', '_', 'g')),
    "utilizaFatorR" = "possuiFatorR"
WHERE "codigo" IS NULL;

ALTER TABLE "profissoes" ALTER COLUMN "codigo" SET NOT NULL;
CREATE UNIQUE INDEX "profissoes_codigo_key" ON "profissoes"("codigo");

ALTER TABLE "parametros_tributarios"
  ALTER COLUMN "aliquotaInssProLabore" TYPE DECIMAL(7,6)
    USING "aliquotaInssProLabore"::DECIMAL(7,6),
  ALTER COLUMN "fatorRMinimo" TYPE DECIMAL(7,6)
    USING "fatorRMinimo"::DECIMAL(7,6),
  ALTER COLUMN "limiteRendaMensal" DROP NOT NULL,
  ADD COLUMN "regrasIrpf" JSONB,
  ADD COLUMN "regrasInss" JSONB,
  ADD COLUMN "regrasDividendos" JSONB,
  ADD COLUMN "regrasCbsIbs" JSONB,
  ADD COLUMN "observacoesVigencia" TEXT;

ALTER TABLE "faixas_tributarias"
  ALTER COLUMN "aliquotaNominal" TYPE DECIMAL(7,6)
    USING "aliquotaNominal"::DECIMAL(7,6);

ALTER TABLE "faixas_irpf"
  ALTER COLUMN "aliquota" TYPE DECIMAL(7,6)
    USING "aliquota"::DECIMAL(7,6);

ALTER TABLE "simulacoes"
  ADD COLUMN "ano" INTEGER,
  ADD COLUMN "rendaMensal" DECIMAL(14,2),
  ADD COLUMN "custosMensais" DECIMAL(14,2),
  ADD COLUMN "receitaBruta12m" DECIMAL(16,2),
  ADD COLUMN "folhaPagamento12m" DECIMAL(16,2),
  ADD COLUMN "rendaLiquidaPF" DECIMAL(14,2),
  ADD COLUMN "rendaLiquidaPJ" DECIMAL(14,2),
  ADD COLUMN "diferencaRendaLiquida" DECIMAL(14,2),
  ADD COLUMN "memoriaCalculo" JSONB;

ALTER TABLE "simulacoes"
  ALTER COLUMN "impostoPF" TYPE DECIMAL(14,2)
    USING ROUND("impostoPF"::NUMERIC, 2),
  ALTER COLUMN "impostoPJ" TYPE DECIMAL(14,2)
    USING ROUND("impostoPJ"::NUMERIC, 2),
  ALTER COLUMN "fatorR" TYPE DECIMAL(7,6)
    USING "fatorR"::DECIMAL(7,6),
  ALTER COLUMN "aliquotaEfetiva" TYPE DECIMAL(7,6)
    USING "aliquotaEfetiva"::DECIMAL(7,6);

CREATE INDEX "simulacoes_ano_idx" ON "simulacoes"("ano");


-- Todos os valores monetários, inclusive os campos legados mantidos para a API,
-- passam a usar DECIMAL para evitar imprecisão binária de ponto flutuante.
ALTER TABLE "simulacoes"
  ALTER COLUMN "faturamento" TYPE DECIMAL(14,2)
    USING ROUND("faturamento"::NUMERIC, 2),
  ALTER COLUMN "custos" TYPE DECIMAL(14,2)
    USING ROUND("custos"::NUMERIC, 2),
  ALTER COLUMN "proLabore" TYPE DECIMAL(14,2)
    USING ROUND("proLabore"::NUMERIC, 2),
  ALTER COLUMN "economiaMensal" TYPE DECIMAL(14,2)
    USING ROUND("economiaMensal"::NUMERIC, 2),
  ALTER COLUMN "simplesNacional" TYPE DECIMAL(14,2)
    USING ROUND("simplesNacional"::NUMERIC, 2),
  ALTER COLUMN "inssProLabore" TYPE DECIMAL(14,2)
    USING ROUND("inssProLabore"::NUMERIC, 2);

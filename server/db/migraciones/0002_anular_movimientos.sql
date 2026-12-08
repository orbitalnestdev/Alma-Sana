ALTER TABLE "movimientos_caja" ADD COLUMN "anulado_en" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "movimientos_caja" ADD COLUMN "motivo_anulacion" text;
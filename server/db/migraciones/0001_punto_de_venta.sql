CREATE TABLE "cajas" (
	"id" text PRIMARY KEY NOT NULL,
	"numero" serial NOT NULL,
	"abierta_en" timestamp with time zone NOT NULL,
	"fondo_inicial" numeric NOT NULL,
	"cerrada_en" timestamp with time zone,
	"efectivo_contado" numeric,
	"efectivo_esperado" numeric,
	"nota" text DEFAULT '' NOT NULL,
	CONSTRAINT "cajas_fondo_no_negativo" CHECK ("cajas"."fondo_inicial" >= 0)
);
--> statement-breakpoint
CREATE TABLE "imagenes" (
	"id" text PRIMARY KEY NOT NULL,
	"miniatura" "bytea" NOT NULL,
	"grande" "bytea" NOT NULL,
	"creado_en" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "movimientos_caja" (
	"id" text PRIMARY KEY NOT NULL,
	"caja_id" text NOT NULL,
	"creado_en" timestamp with time zone NOT NULL,
	"tipo" text NOT NULL,
	"monto" numeric NOT NULL,
	"motivo" text NOT NULL,
	CONSTRAINT "movimientos_caja_monto_positivo" CHECK ("movimientos_caja"."monto" > 0)
);
--> statement-breakpoint
CREATE TABLE "movimientos_stock" (
	"id" text PRIMARY KEY NOT NULL,
	"producto_id" text,
	"creado_en" timestamp with time zone NOT NULL,
	"tipo" text NOT NULL,
	"cantidad" numeric NOT NULL,
	"stock_resultante" numeric NOT NULL,
	"motivo" text DEFAULT '' NOT NULL,
	"venta_id" text
);
--> statement-breakpoint
CREATE TABLE "venta_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"venta_id" text NOT NULL,
	"posicion" integer NOT NULL,
	"producto_id" text,
	"nombre" text NOT NULL,
	"modalidad" text NOT NULL,
	"cantidad" numeric NOT NULL,
	"precio_unitario" numeric NOT NULL,
	"subtotal" numeric NOT NULL,
	"costo_unitario" numeric NOT NULL,
	"costo" numeric NOT NULL,
	CONSTRAINT "venta_items_cantidad_positiva" CHECK ("venta_items"."cantidad" > 0)
);
--> statement-breakpoint
CREATE TABLE "venta_pagos" (
	"id" serial PRIMARY KEY NOT NULL,
	"venta_id" text NOT NULL,
	"medio" text NOT NULL,
	"monto" numeric NOT NULL,
	CONSTRAINT "venta_pagos_monto_positivo" CHECK ("venta_pagos"."monto" > 0)
);
--> statement-breakpoint
CREATE TABLE "ventas" (
	"id" text PRIMARY KEY NOT NULL,
	"numero" serial NOT NULL,
	"creado_en" timestamp with time zone NOT NULL,
	"caja_id" text NOT NULL,
	"estado" text NOT NULL,
	"subtotal" numeric NOT NULL,
	"descuento" numeric NOT NULL,
	"total" numeric NOT NULL,
	"costo" numeric NOT NULL,
	"ganancia" numeric NOT NULL,
	"efectivo_recibido" numeric,
	"vuelto" numeric,
	"nota" text DEFAULT '' NOT NULL,
	"anulada_en" timestamp with time zone,
	"motivo_anulacion" text,
	CONSTRAINT "ventas_total_no_negativo" CHECK ("ventas"."total" >= 0)
);
--> statement-breakpoint
ALTER TABLE "productos" ADD COLUMN "imagen_id" text;--> statement-breakpoint
ALTER TABLE "productos" ADD COLUMN "stock" numeric;--> statement-breakpoint
ALTER TABLE "productos" ADD COLUMN "stock_minimo" numeric;--> statement-breakpoint
ALTER TABLE "movimientos_caja" ADD CONSTRAINT "movimientos_caja_caja_id_cajas_id_fk" FOREIGN KEY ("caja_id") REFERENCES "public"."cajas"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movimientos_stock" ADD CONSTRAINT "movimientos_stock_producto_id_productos_id_fk" FOREIGN KEY ("producto_id") REFERENCES "public"."productos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movimientos_stock" ADD CONSTRAINT "movimientos_stock_venta_id_ventas_id_fk" FOREIGN KEY ("venta_id") REFERENCES "public"."ventas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "venta_items" ADD CONSTRAINT "venta_items_venta_id_ventas_id_fk" FOREIGN KEY ("venta_id") REFERENCES "public"."ventas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "venta_items" ADD CONSTRAINT "venta_items_producto_id_productos_id_fk" FOREIGN KEY ("producto_id") REFERENCES "public"."productos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "venta_pagos" ADD CONSTRAINT "venta_pagos_venta_id_ventas_id_fk" FOREIGN KEY ("venta_id") REFERENCES "public"."ventas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ventas" ADD CONSTRAINT "ventas_caja_id_cajas_id_fk" FOREIGN KEY ("caja_id") REFERENCES "public"."cajas"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cajas_una_abierta" ON "cajas" USING btree ((true)) WHERE "cajas"."cerrada_en" is null;--> statement-breakpoint
CREATE INDEX "cajas_abierta_idx" ON "cajas" USING btree ("abierta_en");--> statement-breakpoint
CREATE INDEX "movimientos_caja_caja_idx" ON "movimientos_caja" USING btree ("caja_id");--> statement-breakpoint
CREATE INDEX "movimientos_stock_producto_idx" ON "movimientos_stock" USING btree ("producto_id","creado_en");--> statement-breakpoint
CREATE INDEX "movimientos_stock_venta_idx" ON "movimientos_stock" USING btree ("venta_id");--> statement-breakpoint
CREATE INDEX "venta_items_venta_idx" ON "venta_items" USING btree ("venta_id");--> statement-breakpoint
CREATE INDEX "venta_items_producto_idx" ON "venta_items" USING btree ("producto_id");--> statement-breakpoint
CREATE INDEX "venta_pagos_venta_idx" ON "venta_pagos" USING btree ("venta_id");--> statement-breakpoint
CREATE INDEX "ventas_creado_idx" ON "ventas" USING btree ("creado_en");--> statement-breakpoint
CREATE INDEX "ventas_caja_idx" ON "ventas" USING btree ("caja_id");
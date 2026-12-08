CREATE TABLE "calculos" (
	"id" text PRIMARY KEY NOT NULL,
	"creado_en" timestamp with time zone NOT NULL,
	"producto_id" text,
	"producto_nombre" text NOT NULL,
	"precio_final" numeric NOT NULL,
	"datos" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "configuracion" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"datos" jsonb NOT NULL,
	"actualizado_en" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "opciones_comerciales" (
	"id" text PRIMARY KEY NOT NULL,
	"grupo" text NOT NULL,
	"nombre" text NOT NULL,
	"porcentaje" numeric NOT NULL,
	"tipos_producto_ids" text[] DEFAULT '{}'::text[] NOT NULL,
	"predeterminada_para" text[] DEFAULT '{}'::text[] NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone NOT NULL,
	"actualizado_en" timestamp with time zone NOT NULL,
	CONSTRAINT "opciones_porcentaje_no_negativo" CHECK ("opciones_comerciales"."porcentaje" >= 0)
);
--> statement-breakpoint
CREATE TABLE "pines_acceso" (
	"rol" text PRIMARY KEY NOT NULL,
	"pin_hash" text NOT NULL,
	"actualizado_en" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "presentaciones" (
	"id" text PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"cantidad" numeric NOT NULL,
	"unidad" text NOT NULL,
	"tipo_producto_id" text NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone NOT NULL,
	"actualizado_en" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "productos" (
	"id" text PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"sku" text DEFAULT '' NOT NULL,
	"categoria" text DEFAULT '' NOT NULL,
	"proveedor_id" text,
	"tipo_producto_id" text NOT NULL,
	"costo" numeric NOT NULL,
	"condicion_iva" text NOT NULL,
	"opcion_iva_id" text,
	"opcion_descuento_id" text,
	"opcion_flete_id" text,
	"opcion_ganancia_id" text,
	"precio_final" numeric,
	"precio_actualizado_en" timestamp with time zone,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone NOT NULL,
	"actualizado_en" timestamp with time zone NOT NULL,
	CONSTRAINT "productos_costo_no_negativo" CHECK ("productos"."costo" >= 0)
);
--> statement-breakpoint
CREATE TABLE "proveedores" (
	"id" text PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"cuit" text DEFAULT '' NOT NULL,
	"contacto" text DEFAULT '' NOT NULL,
	"telefono" text DEFAULT '' NOT NULL,
	"correo" text DEFAULT '' NOT NULL,
	"direccion" text DEFAULT '' NOT NULL,
	"notas" text DEFAULT '' NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone NOT NULL,
	"actualizado_en" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sesiones" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"admin_hasta" timestamp with time zone,
	"expira_en" timestamp with time zone NOT NULL,
	"creado_en" timestamp with time zone NOT NULL,
	"ultimo_uso" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tipos_producto" (
	"id" text PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"descripcion" text DEFAULT '' NOT NULL,
	"modalidad" text NOT NULL,
	"unidad_base" text NOT NULL,
	"icono" text NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone NOT NULL,
	"actualizado_en" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "presentaciones" ADD CONSTRAINT "presentaciones_tipo_producto_id_tipos_producto_id_fk" FOREIGN KEY ("tipo_producto_id") REFERENCES "public"."tipos_producto"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "productos" ADD CONSTRAINT "productos_proveedor_id_proveedores_id_fk" FOREIGN KEY ("proveedor_id") REFERENCES "public"."proveedores"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "productos" ADD CONSTRAINT "productos_tipo_producto_id_tipos_producto_id_fk" FOREIGN KEY ("tipo_producto_id") REFERENCES "public"."tipos_producto"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "productos" ADD CONSTRAINT "productos_opcion_iva_id_opciones_comerciales_id_fk" FOREIGN KEY ("opcion_iva_id") REFERENCES "public"."opciones_comerciales"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "productos" ADD CONSTRAINT "productos_opcion_descuento_id_opciones_comerciales_id_fk" FOREIGN KEY ("opcion_descuento_id") REFERENCES "public"."opciones_comerciales"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "productos" ADD CONSTRAINT "productos_opcion_flete_id_opciones_comerciales_id_fk" FOREIGN KEY ("opcion_flete_id") REFERENCES "public"."opciones_comerciales"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "productos" ADD CONSTRAINT "productos_opcion_ganancia_id_opciones_comerciales_id_fk" FOREIGN KEY ("opcion_ganancia_id") REFERENCES "public"."opciones_comerciales"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "calculos_creado_idx" ON "calculos" USING btree ("creado_en");--> statement-breakpoint
CREATE INDEX "opciones_grupo_idx" ON "opciones_comerciales" USING btree ("grupo");--> statement-breakpoint
CREATE INDEX "presentaciones_tipo_idx" ON "presentaciones" USING btree ("tipo_producto_id");--> statement-breakpoint
CREATE INDEX "productos_proveedor_idx" ON "productos" USING btree ("proveedor_id");--> statement-breakpoint
CREATE INDEX "productos_tipo_idx" ON "productos" USING btree ("tipo_producto_id");--> statement-breakpoint
CREATE INDEX "productos_opcion_iva_idx" ON "productos" USING btree ("opcion_iva_id");--> statement-breakpoint
CREATE INDEX "productos_opcion_descuento_idx" ON "productos" USING btree ("opcion_descuento_id");--> statement-breakpoint
CREATE INDEX "productos_opcion_flete_idx" ON "productos" USING btree ("opcion_flete_id");--> statement-breakpoint
CREATE INDEX "productos_opcion_ganancia_idx" ON "productos" USING btree ("opcion_ganancia_id");--> statement-breakpoint
CREATE UNIQUE INDEX "proveedores_nombre_unico" ON "proveedores" USING btree (lower("nombre"));--> statement-breakpoint
CREATE INDEX "sesiones_expira_idx" ON "sesiones" USING btree ("expira_en");
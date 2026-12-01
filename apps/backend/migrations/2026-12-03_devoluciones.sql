-- Devoluciones parciales de ventas en tienda y pedidos en línea (#42).
-- Una devolución repone stock (con movimiento de inventario), revierte los puntos proporcionales y
-- reembolsa el monto: en tarjeta por Stripe, en efectivo contra el turno de caja de quien la registra.

CREATE TABLE IF NOT EXISTS public.devolucion (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    venta_id uuid REFERENCES public.venta(id),
    pedido_linea_id uuid REFERENCES public.pedido_linea(id),
    empleado_id uuid NOT NULL REFERENCES public.empleado(id),
    fecha timestamp without time zone DEFAULT now() NOT NULL,
    monto numeric(10,2) NOT NULL CHECK (monto > 0),
    medio_reembolso character varying(20) NOT NULL CHECK (medio_reembolso IN ('efectivo', 'tarjeta')),
    referencia_reembolso character varying(100),
    puntos_revertidos integer DEFAULT 0 NOT NULL CHECK (puntos_revertidos >= 0),
    motivo text,
    turno_id uuid REFERENCES public.turno_caja(id),
    CONSTRAINT devolucion_un_origen CHECK ((venta_id IS NOT NULL) <> (pedido_linea_id IS NOT NULL))
);

COMMENT ON TABLE public.devolucion IS 'Devoluciones parciales: inmutables; el monto reembolsado y los puntos revertidos quedan registrados';

CREATE TABLE IF NOT EXISTS public.detalle_devolucion (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    devolucion_id uuid NOT NULL REFERENCES public.devolucion(id),
    libro_id uuid NOT NULL REFERENCES public.libro(id),
    cantidad integer NOT NULL CHECK (cantidad > 0),
    monto numeric(10,2) NOT NULL CHECK (monto >= 0)
);

CREATE INDEX IF NOT EXISTS devolucion_venta_id_idx ON public.devolucion (venta_id);
CREATE INDEX IF NOT EXISTS devolucion_pedido_linea_id_idx ON public.devolucion (pedido_linea_id);
CREATE INDEX IF NOT EXISTS devolucion_turno_id_idx ON public.devolucion (turno_id);
CREATE INDEX IF NOT EXISTS devolucion_fecha_idx ON public.devolucion (fecha DESC);
CREATE INDEX IF NOT EXISTS detalle_devolucion_devolucion_id_idx ON public.detalle_devolucion (devolucion_id);

INSERT INTO public.configuracion (clave, valor, tipo_dato, descripcion)
VALUES ('dias_devolucion', '15', 'integer', 'Días, desde la compra, en que se aceptan devoluciones')
ON CONFLICT (clave) DO NOTHING;

-- Apertura y corte de caja por turno (#43).
-- Un empleado tiene como máximo un turno abierto. Cada venta de mostrador queda ligada al turno en el
-- que se cobró; una venta cancelada guarda el turno en el que se devolvió el dinero, para que el
-- efectivo esperado del corte descuente las devoluciones.

CREATE TABLE IF NOT EXISTS public.turno_caja (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    empleado_id uuid NOT NULL REFERENCES public.empleado(id),
    abierto_en timestamp without time zone DEFAULT now() NOT NULL,
    fondo_inicial numeric(10,2) NOT NULL CHECK (fondo_inicial >= 0),
    cerrado_en timestamp without time zone,
    efectivo_contado numeric(10,2) CHECK (efectivo_contado >= 0),
    efectivo_esperado numeric(10,2),
    diferencia numeric(10,2),
    ventas_efectivo numeric(10,2),
    ventas_tarjeta numeric(10,2),
    devoluciones_efectivo numeric(10,2),
    num_ventas integer,
    notas text,
    CONSTRAINT turno_caja_cierre_completo CHECK (
        (cerrado_en IS NULL AND efectivo_contado IS NULL)
        OR (cerrado_en IS NOT NULL AND efectivo_contado IS NOT NULL AND efectivo_esperado IS NOT NULL)
    )
);

COMMENT ON TABLE public.turno_caja IS 'Turnos de caja: fondo inicial al abrir; al cerrar guarda el corte (esperado, contado y diferencia)';

CREATE UNIQUE INDEX IF NOT EXISTS turno_caja_un_abierto_por_empleado
    ON public.turno_caja (empleado_id) WHERE cerrado_en IS NULL;
CREATE INDEX IF NOT EXISTS turno_caja_abierto_en_idx ON public.turno_caja (abierto_en DESC);

ALTER TABLE public.venta ADD COLUMN IF NOT EXISTS turno_id uuid REFERENCES public.turno_caja(id);
ALTER TABLE public.venta ADD COLUMN IF NOT EXISTS turno_cancelacion_id uuid REFERENCES public.turno_caja(id);
CREATE INDEX IF NOT EXISTS venta_turno_id_idx ON public.venta (turno_id);
CREATE INDEX IF NOT EXISTS venta_turno_cancelacion_id_idx ON public.venta (turno_cancelacion_id);

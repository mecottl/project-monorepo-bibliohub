-- Referencia del cobro con tarjeta en terminal (POS). Permite reembolsar al cancelar la venta
-- y evita usar el mismo cobro en dos ventas.
ALTER TABLE public.venta ADD COLUMN IF NOT EXISTS referencia_pago varchar(100);

CREATE UNIQUE INDEX IF NOT EXISTS venta_referencia_pago_key
    ON public.venta (referencia_pago) WHERE referencia_pago IS NOT NULL;

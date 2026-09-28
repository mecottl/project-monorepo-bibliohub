-- Compras como invitado: el contacto que dejó el comprador (teléfono/correo, ambos opcionales) viaja en el
-- pedido, porque puede no coincidir con ningún cliente (compra sin teléfono o con el de una cuenta ajena).
ALTER TABLE public.pedido_linea
    ADD COLUMN IF NOT EXISTS contacto_telefono character varying(20),
    ADD COLUMN IF NOT EXISTS contacto_email character varying(150);

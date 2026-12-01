-- Puntos: niveles de cliente con multiplicador de acumulación y caducidad configurable (#57).
--
-- Nivel = compras de los últimos 12 meses (ventas en tienda y pedidos en línea pagados, sin cancelados y
-- sin lo devuelto). Bronce (multiplicador 1), Plata y Oro según los umbrales de configuración. El
-- multiplicador solo afecta a los puntos que se ganan en compras nuevas.
-- La caducidad (dias_expiracion_puntos; 0 = los puntos no caducan) la aplica el backend con movimientos
-- 'canjeado' (concepto «Puntos vencidos»), así transaccion_puntos sigue siendo la fuente de verdad.

INSERT INTO public.configuracion (clave, valor, tipo_dato, descripcion) VALUES
  ('dias_expiracion_puntos', '0', 'integer', 'Días tras los que caducan los puntos no usados (0 = no caducan)'),
  ('dias_aviso_expiracion', '30', 'integer', 'Días de anticipación para avisar al cliente de puntos por vencer'),
  ('nivel_plata_desde', '3000', 'numeric', 'Compras de los últimos 12 meses (MXN) para nivel Plata'),
  ('nivel_oro_desde', '8000', 'numeric', 'Compras de los últimos 12 meses (MXN) para nivel Oro'),
  ('multiplicador_plata', '1.25', 'numeric', 'Multiplicador de puntos ganados del nivel Plata'),
  ('multiplicador_oro', '1.5', 'numeric', 'Multiplicador de puntos ganados del nivel Oro')
ON CONFLICT (clave) DO NOTHING;

CREATE OR REPLACE FUNCTION public.nivel_cliente(p_cliente_id uuid)
 RETURNS TABLE(nivel text, multiplicador numeric, compras_anio numeric)
 LANGUAGE plpgsql
 STABLE
AS $function$
DECLARE
    v_compras NUMERIC;
    v_plata   NUMERIC := COALESCE((SELECT valor::NUMERIC FROM configuracion WHERE clave = 'nivel_plata_desde'), 3000);
    v_oro     NUMERIC := COALESCE((SELECT valor::NUMERIC FROM configuracion WHERE clave = 'nivel_oro_desde'), 8000);
BEGIN
    SELECT COALESCE((SELECT SUM(v.total) FROM venta v
                      WHERE v.cliente_id = p_cliente_id AND v.estado = 'completada'
                        AND v.fecha >= now() - interval '365 days'), 0)
         + COALESCE((SELECT SUM(p.total) FROM pedido_linea p
                      WHERE p.cliente_id = p_cliente_id AND p.estado <> 'cancelado' AND p.estado_pago = 'pagado'
                        AND p.fecha >= now() - interval '365 days'), 0)
         - COALESCE((SELECT SUM(d.monto) FROM devolucion d
                      LEFT JOIN venta v ON v.id = d.venta_id
                      LEFT JOIN pedido_linea p ON p.id = d.pedido_linea_id
                      WHERE COALESCE(v.cliente_id, p.cliente_id) = p_cliente_id
                        AND d.fecha >= now() - interval '365 days'), 0)
      INTO v_compras;
    v_compras := GREATEST(v_compras, 0);

    compras_anio := v_compras;
    IF v_compras >= v_oro THEN
        nivel := 'Oro';
        multiplicador := COALESCE((SELECT valor::NUMERIC FROM configuracion WHERE clave = 'multiplicador_oro'), 1.5);
    ELSIF v_compras >= v_plata THEN
        nivel := 'Plata';
        multiplicador := COALESCE((SELECT valor::NUMERIC FROM configuracion WHERE clave = 'multiplicador_plata'), 1.25);
    ELSE
        nivel := 'Bronce';
        multiplicador := 1;
    END IF;
    RETURN NEXT;
END;
$function$;

CREATE OR REPLACE FUNCTION public.calcular_totales_pedido(p_cliente_id uuid, p_tipo_entrega character varying, p_puntos_usados integer)
 RETURNS TABLE(subtotal numeric, descuento_puntos numeric, costo_envio numeric, total numeric, puntos_ganados integer)
 LANGUAGE plpgsql
 STABLE
AS $function$
DECLARE
    v_tasa_canje    NUMERIC;
    v_tasa_acum     INT;
    v_envio_default NUMERIC(10,2);
    v_envio_gratis  NUMERIC(10,2);
    v_carrito_id    UUID;
    v_subtotal      NUMERIC(10,2);
    v_descuento     NUMERIC(10,2) := 0;
    v_costo_envio   NUMERIC(10,2) := 0;
    v_neto          NUMERIC(10,2);
BEGIN
    v_tasa_canje := COALESCE((SELECT valor::NUMERIC FROM configuracion WHERE clave = 'tasa_puntos_canje'), 1);
    SELECT valor::INT     INTO v_tasa_acum     FROM configuracion WHERE clave = 'tasa_puntos_acumulacion';
    SELECT valor::NUMERIC INTO v_envio_default FROM configuracion WHERE clave = 'costo_envio_default';
    SELECT valor::NUMERIC INTO v_envio_gratis  FROM configuracion WHERE clave = 'envio_gratis_desde';

    SELECT id INTO v_carrito_id FROM carrito WHERE cliente_id = p_cliente_id;
    IF v_carrito_id IS NULL THEN
        RAISE EXCEPTION 'El cliente % no tiene carrito activo', p_cliente_id;
    END IF;

    SELECT COALESCE(SUM(ic.cantidad * l.precio_venta), 0) INTO v_subtotal
    FROM item_carrito ic
    JOIN libro l ON l.id = ic.libro_id
    WHERE ic.carrito_id = v_carrito_id;

    IF p_puntos_usados > 0 THEN
        v_descuento := p_puntos_usados * v_tasa_canje;
    END IF;

    IF p_tipo_entrega = 'envio_a_domicilio' THEN
        v_costo_envio := CASE WHEN v_subtotal >= v_envio_gratis THEN 0 ELSE v_envio_default END;
    END IF;

    v_neto := GREATEST(v_subtotal - v_descuento, 0);

    RETURN QUERY SELECT v_subtotal, v_descuento, v_costo_envio,
                        v_neto + v_costo_envio, FLOOR(v_neto * (SELECT n.multiplicador FROM nivel_cliente(p_cliente_id) n) / v_tasa_acum)::INT;
END;
$function$;

CREATE OR REPLACE FUNCTION public.confirmar_venta_pos(p_cliente_id uuid, p_empleado_id uuid, p_medio_pago character varying, p_puntos_usados integer, p_items jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
AS $function$

DECLARE
    v_tasa_canje     NUMERIC := 1;

    v_venta_id        UUID;

    v_subtotal        NUMERIC(10,2) := 0;

    v_descuento       NUMERIC(10,2) := 0;

    v_total           NUMERIC(10,2);

    v_puntos_ganados  INT := 0;

    v_tasa_acum       INT;
    v_mult            NUMERIC := 1;

    v_item            JSONB;

    v_libro_id        UUID;

    v_cantidad        INT;

    v_precio          NUMERIC(10,2);

    v_linea           NUMERIC(10,2);

    v_stock           INT;

    v_saldo           INT;
BEGIN
    v_tasa_canje := COALESCE((SELECT valor::NUMERIC FROM configuracion WHERE clave = 'tasa_puntos_canje'), 1);

    SELECT valor::INT INTO v_tasa_acum

    FROM configuracion WHERE clave = 'tasa_puntos_acumulacion';



    -- Paso 1: validar stock y acumular subtotal

    FOR v_item IN SELECT value FROM jsonb_array_elements(p_items)

    LOOP

        v_libro_id := (v_item->>'libro_id')::UUID;

        v_cantidad := (v_item->>'cantidad')::INT;

        v_precio   := (v_item->>'precio_unitario')::NUMERIC;



        SELECT stock_actual INTO v_stock

        FROM libro WHERE id = v_libro_id FOR UPDATE;



        IF v_stock < v_cantidad THEN

            RAISE EXCEPTION 'Stock insuficiente para libro %', v_libro_id;

        END IF;



        v_subtotal := v_subtotal + (v_cantidad * v_precio);

    END LOOP;



    -- Validar los puntos: no pueden exceder el saldo ni el valor de la venta (#71).
    IF p_puntos_usados < 0 THEN
        RAISE EXCEPTION 'Los puntos a usar no pueden ser negativos';
    END IF;
    IF p_puntos_usados > 0 AND p_cliente_id IS NOT NULL THEN
        SELECT puntos_saldo INTO v_saldo FROM cliente WHERE id = p_cliente_id FOR UPDATE;
        IF v_saldo IS NULL THEN
            RAISE EXCEPTION 'El cliente % no existe', p_cliente_id;
        END IF;
        IF p_puntos_usados > v_saldo THEN
            RAISE EXCEPTION 'El cliente no tiene suficientes puntos (tiene %, intentas usar %)', v_saldo, p_puntos_usados;
        END IF;
        IF p_puntos_usados * v_tasa_canje > v_subtotal THEN
            RAISE EXCEPTION 'Se están usando más puntos de los necesarios para esta venta';
        END IF;
    END IF;

    -- Paso 2: descuento y totales

    IF p_puntos_usados > 0 AND p_cliente_id IS NOT NULL THEN

        v_descuento := p_puntos_usados * v_tasa_canje;

    END IF;



    v_total          := GREATEST(v_subtotal - v_descuento, 0);

    -- Multiplicador de acumulación según el nivel del cliente (#57).
    IF p_cliente_id IS NOT NULL THEN
        SELECT n.multiplicador INTO v_mult FROM nivel_cliente(p_cliente_id) n;
    END IF;
    v_puntos_ganados := FLOOR(v_total * COALESCE(v_mult, 1) / v_tasa_acum);



    -- Paso 3: INSERT venta

    INSERT INTO venta (

        cliente_id, empleado_id, subtotal, descuento_puntos,

        total, medio_pago, puntos_usados, puntos_ganados

    )

    VALUES (

        p_cliente_id, p_empleado_id, v_subtotal, v_descuento,

        v_total, p_medio_pago, p_puntos_usados, v_puntos_ganados

    )

    RETURNING id INTO v_venta_id;



    -- Paso 4: detalles + stock

    FOR v_item IN SELECT value FROM jsonb_array_elements(p_items)

    LOOP

        v_libro_id := (v_item->>'libro_id')::UUID;

        v_cantidad := (v_item->>'cantidad')::INT;

        v_precio   := (v_item->>'precio_unitario')::NUMERIC;

        v_linea    := v_cantidad * v_precio;



        INSERT INTO detalle_venta

            (venta_id, libro_id, cantidad, precio_unitario, subtotal_linea)

        VALUES (v_venta_id, v_libro_id, v_cantidad, v_precio, v_linea);



        UPDATE libro

        SET stock_actual = stock_actual - v_cantidad

        WHERE id = v_libro_id;

    END LOOP;



    -- Paso 5: puntos

    IF p_cliente_id IS NOT NULL THEN

        IF p_puntos_usados > 0 THEN

            INSERT INTO transaccion_puntos

                (cliente_id, tipo, puntos, canal, venta_id, concepto)

            VALUES (p_cliente_id, 'canjeado', p_puntos_usados, 'pos',

                    v_venta_id, 'Canje en venta POS');

        END IF;

        IF v_puntos_ganados > 0 THEN

            INSERT INTO transaccion_puntos

                (cliente_id, tipo, puntos, canal, venta_id, concepto)

            VALUES (p_cliente_id, 'ganado', v_puntos_ganados, 'pos',

                    v_venta_id, 'Compra en tienda física');

        END IF;

    END IF;



    RETURN v_venta_id;

END;

$function$;

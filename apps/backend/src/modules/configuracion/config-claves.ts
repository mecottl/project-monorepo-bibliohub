export const CONFIG = {
  tasaPuntosAcumulacion: 'tasa_puntos_acumulacion',
  tasaPuntosCanje: 'tasa_puntos_canje',
  costoEnvioDefault: 'costo_envio_default',
  envioGratisDesde: 'envio_gratis_desde',
  diasDevolucion: 'dias_devolucion',
  diasExpiracionPuntos: 'dias_expiracion_puntos',
  diasAvisoExpiracion: 'dias_aviso_expiracion',
  nivelPlataDesde: 'nivel_plata_desde',
  nivelOroDesde: 'nivel_oro_desde',
  multiplicadorPlata: 'multiplicador_plata',
  multiplicadorOro: 'multiplicador_oro',
} as const;

export type ConfigClave = (typeof CONFIG)[keyof typeof CONFIG];

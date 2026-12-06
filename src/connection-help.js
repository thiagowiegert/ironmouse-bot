export function connectionHint(error) {
  const details = [error?.message, error?.code, error?.cause?.message, error?.cause?.code].join(' ');
  if (/ENOTFOUND|EAI_AGAIN|getaddrinfo/i.test(details)) return 'No se pudo resolver el servidor de WhatsApp (DNS). Ejecuta node iniciar diagnose. No borres la sesión: cambiar el QR no corrige un error de DNS.';
  if (/ETIMEDOUT|ECONNREFUSED|ENETUNREACH|EHOSTUNREACH/i.test(details)) return 'No se pudo alcanzar WhatsApp. Revisa Internet, VPN, proxy o firewall y ejecuta node iniciar diagnose.';
  const code = error?.output?.statusCode;
  if (code === 428) return 'WhatsApp cerró el transporte de la conexión (428). Se intentará reconectar conservando la sesión; este código no significa que debas vincular de nuevo.';
  if (code === 401) return 'WhatsApp rechazó la sesión guardada. Usa node iniciar new para vincular de nuevo conservando la carpeta anterior.';
  if (code === 440) return 'Otra instancia está usando esta cuenta. Cierra la otra ventana o proceso del bot antes de reiniciar.';
  if (code === 405) return 'WhatsApp rechazó la conexión (405). Ejecuta node iniciar diagnose; puede ser incompatibilidad del protocolo, no un fallo de tus credenciales.';
  if (code === 408) return 'La conexión agotó el tiempo de espera. Revisa el error original anterior y ejecuta node iniciar diagnose.';
  return '';
}

/** URL pública de una portada según el driver de almacenamiento configurado. */
export function portadaUrl(key: string, baseUrl: string): string {
  if (process.env.STORAGE_DRIVER === 'supabase' && process.env.SUPABASE_URL) {
    return `${process.env.SUPABASE_URL}/storage/v1/object/public/portadas/${key}`;
  }
  return `${baseUrl}/uploads/portadas/${key}`;
}

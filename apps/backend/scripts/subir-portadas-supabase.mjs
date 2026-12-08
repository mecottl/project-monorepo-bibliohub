// Sube las portadas de uploads/portadas al bucket «portadas» de Supabase Storage.
// Uso: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/subir-portadas-supabase.mjs
// Es idempotente: sobrescribe (x-upsert) y conserva los mismos nombres, que son las keys de libro.imagen_key.
import { readdir, readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';

const url = process.env.SUPABASE_URL;
const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !clave) {
  console.error('Faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en el entorno.');
  process.exit(1);
}

const tipos = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};
const carpeta = join(process.cwd(), 'uploads', 'portadas');
const archivos = await readdir(carpeta);

let subidas = 0;
let fallidas = 0;
for (const nombre of archivos) {
  const res = await fetch(`${url}/storage/v1/object/portadas/${nombre}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${clave}`,
      'Content-Type': tipos[extname(nombre).toLowerCase()] ?? 'application/octet-stream',
      'x-upsert': 'true',
    },
    body: await readFile(join(carpeta, nombre)),
  });
  if (res.ok) subidas++;
  else {
    fallidas++;
    console.error(`${nombre}: ${res.status} ${await res.text()}`);
  }
}
console.log(`Portadas subidas: ${subidas} de ${archivos.length}. Fallidas: ${fallidas}.`);
process.exit(fallidas ? 1 : 0);

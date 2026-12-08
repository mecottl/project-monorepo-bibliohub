#!/usr/bin/env bash
# Copia el catálogo (editoriales, categorías, autores, libros y libro_autor) de la base local a
# la base en la nube y sube las portadas al bucket de Supabase Storage.
# Es idempotente: las filas que ya existen se omiten y las portadas se sobrescriben.
#
# Uso, desde apps/backend:
#   export DESTINO_DB_URL="postgresql://postgres.<ref>:<contraseña>@<host-pooler>:5432/postgres"
#   export SUPABASE_URL="https://<ref>.supabase.co"
#   export SUPABASE_SERVICE_ROLE_KEY="<clave service_role>"
#   bash scripts/cargar-catalogo-nube.sh
# La base de origen se toma de ORIGEN_DB_URL o, si no existe, de DB_* en apps/backend/.env.
set -euo pipefail

: "${DESTINO_DB_URL:?Falta DESTINO_DB_URL}"
: "${SUPABASE_URL:?Falta SUPABASE_URL}"
: "${SUPABASE_SERVICE_ROLE_KEY:?Falta SUPABASE_SERVICE_ROLE_KEY}"

if [ -z "${ORIGEN_DB_URL:-}" ]; then
  set -a
  # shellcheck disable=SC1091
  . ./.env
  set +a
  ORIGEN_DB_URL="postgresql://${DB_USERNAME}:${DB_PASSWORD}@${DB_HOST:-localhost}:${DB_PORT:-5432}/${DB_NAME}"
fi

TABLAS=(editorial categoria autor libro libro_autor)
ARGS=()
for t in "${TABLAS[@]}"; do ARGS+=(--table="public.$t"); done

echo "1/2 Copiando catálogo: ${TABLAS[*]}"
pg_dump "$ORIGEN_DB_URL" --data-only --inserts --on-conflict-do-nothing --no-owner "${ARGS[@]}" \
  | psql "$DESTINO_DB_URL" -v ON_ERROR_STOP=1 -q

echo "2/2 Subiendo portadas a Supabase Storage"
node scripts/subir-portadas-supabase.mjs

echo "Catálogo en la nube:"
psql "$DESTINO_DB_URL" -At -c "select count(*) || ' libros, ' || count(imagen_key) || ' con portada' from libro"

import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { extname } from 'path';
import { StorageService } from './storage.interface';

export const BUCKET_PORTADAS = 'portadas';

@Injectable()
export class SupabaseStorageService implements StorageService {
  private readonly url = process.env.SUPABASE_URL ?? '';
  private readonly clave = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

  constructor() {
    if (!this.url || !this.clave) {
      throw new Error('STORAGE_DRIVER=supabase requiere SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY');
    }
  }

  async guardar(archivo: Express.Multer.File): Promise<string> {
    const key = `${randomUUID()}${extname(archivo.originalname)}`;
    const res = await fetch(`${this.url}/storage/v1/object/${BUCKET_PORTADAS}/${key}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.clave}`,
        'Content-Type': archivo.mimetype || 'application/octet-stream',
      },
      body: new Uint8Array(archivo.buffer),
    });
    if (!res.ok) {
      throw new Error(`No se pudo subir la portada a Supabase Storage (${res.status})`);
    }
    return key;
  }

  async eliminar(key: string): Promise<void> {
    const res = await fetch(`${this.url}/storage/v1/object/${BUCKET_PORTADAS}/${key}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${this.clave}` },
    });
    if (!res.ok && res.status !== 404) {
      throw new Error(`No se pudo eliminar la portada en Supabase Storage (${res.status})`);
    }
  }
}

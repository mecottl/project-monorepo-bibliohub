import { portadaUrl } from './portada-url';
import { SupabaseStorageService } from './supabase-storage.service';

describe('portadaUrl', () => {
  const entorno = { ...process.env };
  afterEach(() => {
    process.env = { ...entorno };
  });

  it('con el driver local apunta al backend', () => {
    process.env.STORAGE_DRIVER = 'local';
    expect(portadaUrl('a.jpg', 'http://api')).toBe('http://api/uploads/portadas/a.jpg');
  });

  it('con el driver supabase apunta al bucket público', () => {
    process.env.STORAGE_DRIVER = 'supabase';
    process.env.SUPABASE_URL = 'https://x.supabase.co';
    expect(portadaUrl('a.jpg', 'http://api')).toBe(
      'https://x.supabase.co/storage/v1/object/public/portadas/a.jpg',
    );
  });
});

describe('SupabaseStorageService', () => {
  const entorno = { ...process.env };
  const fetchOriginal = global.fetch;
  beforeEach(() => {
    process.env.SUPABASE_URL = 'https://x.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'clave';
  });
  afterEach(() => {
    process.env = { ...entorno };
    global.fetch = fetchOriginal;
  });

  it('exige URL y clave', () => {
    delete process.env.SUPABASE_URL;
    expect(() => new SupabaseStorageService()).toThrow();
  });

  it('sube al bucket y devuelve la key con la extensión original', async () => {
    const llamada = jest.fn().mockResolvedValue({ ok: true, status: 200 });
    global.fetch = llamada as never;
    const key = await new SupabaseStorageService().guardar({
      originalname: 'portada.png',
      mimetype: 'image/png',
      buffer: Buffer.from('x'),
    } as Express.Multer.File);
    expect(key).toMatch(/\.png$/);
    const [url, init] = llamada.mock.calls[0];
    expect(url).toBe(`https://x.supabase.co/storage/v1/object/portadas/${key}`);
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer clave');
  });

  it('falla si Supabase rechaza la subida', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 403 }) as never;
    await expect(
      new SupabaseStorageService().guardar({
        originalname: 'a.jpg',
        mimetype: 'image/jpeg',
        buffer: Buffer.from('x'),
      } as Express.Multer.File),
    ).rejects.toThrow('403');
  });

  it('eliminar tolera un 404', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 404 }) as never;
    await expect(new SupabaseStorageService().eliminar('a.jpg')).resolves.toBeUndefined();
  });
});

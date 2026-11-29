export const env = {
  get jwtSecret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret && process.env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET environment variable is required in production.');
    }
    return secret || 'dev-only-insecure-jwt-secret-change-in-production';
  },
  get jwtExpiresIn(): string {
    return process.env.JWT_EXPIRES_IN || '7d';
  },
  get cookieName(): string {
    return process.env.COOKIE_NAME || 'ewaste_epr_token';
  },
  get cookieSecure(): boolean {
    return process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production';
  },
  get cookieSameSite(): 'lax' | 'strict' | 'none' {
    const val = (process.env.COOKIE_SAME_SITE || 'lax').toLowerCase();
    if (val === 'strict' || val === 'none') return val;
    return 'lax';
  },
  get corsAllowedOrigins(): string[] {
    const raw = process.env.CORS_ALLOWED_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173';
    return raw
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean);
  },
  get adminBootstrapSecret(): string | undefined {
    return process.env.ADMIN_BOOTSTRAP_SECRET;
  },
  get uploadDir(): string {
    return process.env.UPLOAD_DIR || './public/uploads';
  },
  get maxFileSizeBytes(): number {
    const parsed = Number(process.env.MAX_FILE_SIZE_BYTES || 5 * 1024 * 1024);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 5 * 1024 * 1024;
  },
};

// Error yang sengaja dilempar service. Dipetakan ke JSON oleh error-handler.
// Format respons: { error: { code, message, fields?, ...extra } }
export class AppError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export const badRequest = (code, message, extra) => new AppError(400, code, message, extra);
export const unauthorized = (message = 'Silakan login dulu') => new AppError(401, 'UNAUTHORIZED', message);
export const forbidden = (message = 'Anda tidak punya akses') => new AppError(403, 'FORBIDDEN', message);
export const notFound = (message = 'Data tidak ditemukan') => new AppError(404, 'NOT_FOUND', message);
export const conflict = (code, message, extra) => new AppError(409, code, message, extra);

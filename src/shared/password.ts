export const bcryptPasswordMaxBytes = 72;

export function isBcryptPasswordLengthSupported(password: string) {
  return Buffer.byteLength(password, 'utf8') <= bcryptPasswordMaxBytes;
}

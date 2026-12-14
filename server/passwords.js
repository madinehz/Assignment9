import bcrypt from 'bcrypt';

export const BCRYPT_COST = 12;

const DUMMY_HASH = await bcrypt.hash('dummy-password-for-unknown-emails', BCRYPT_COST);

export function passwordProblem(password) {
  if (typeof password !== 'string') {
    return 'password must be a string';
  }
  if (password.length < 8) {
    return 'password must be at least 8 characters long';
  }
  if (Buffer.byteLength(password, 'utf8') > 72) {
    return 'password must be at most 72 bytes long';
  }
  return null;
}

export function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_COST);
}

export function checkPassword(password, hash) {
  return bcrypt.compare(password, hash ?? DUMMY_HASH);
}
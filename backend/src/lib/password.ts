import bcrypt from "bcrypt";

const BCRYPT_SALT_ROUNDS = 10;

export async function hashPassword(plaintext: string): Promise<string> {
  return bcrypt.hash(plaintext, BCRYPT_SALT_ROUNDS);
}

export async function verifyPassword(
  plaintext: string,
  passwordHash: string
): Promise<boolean> {
  return bcrypt.compare(plaintext, passwordHash);
}

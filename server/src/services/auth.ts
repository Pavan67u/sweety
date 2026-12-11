import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { Prisma } from '../generated/prisma/client.js';
import { config } from '../config.js';
import { db } from '../db.js';
import { HttpError } from '../utils/http-error.js';

const profile = { id: true, name: true, email: true } as const;
const dummyHash = bcrypt.hash('unused placeholder for missing accounts', 12);

export async function signup(name: string, email: string, password: string) {
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    return await db.user.create({
      data: { name, email, passwordHash },
      select: profile,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new HttpError(
        409,
        'An account already exists for this email.',
        'email',
      );
    }
    throw error;
  }
}

export async function login(email: string, password: string) {
  const record = await db.user.findUnique({
    where: { email },
    select: { ...profile, passwordHash: true },
  });
  const matches = await bcrypt.compare(
    password,
    record?.passwordHash ?? (await dummyHash),
  );
  if (!record || !matches)
    throw new HttpError(401, 'Email or password is incorrect.');
  const { id, name } = record;
  const token = jwt.sign({}, config.JWT_SECRET, {
    subject: id,
    expiresIn: '8h',
    algorithm: 'HS256',
    issuer: 'sweety',
  });
  return { user: { id, name, email }, token };
}

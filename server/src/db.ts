import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.js';
import { config } from './config.js';

const schema =
  new URL(config.DATABASE_URL).searchParams.get('schema') ?? 'public';
const adapter = new PrismaPg(
  { connectionString: config.DATABASE_URL },
  { schema },
);
export const db = new PrismaClient({ adapter });

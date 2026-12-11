import 'dotenv/config';
import { z } from 'zod';

export const config = z
  .object({
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    JWT_SECRET: z.string().min(32),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    CLIENT_URL: z
      .url({ protocol: /^https?$/ })
      .default('http://localhost:5173'),
    APP_TIMEZONE: z
      .string()
      .refine((zone) => {
        try {
          new Intl.DateTimeFormat('en', { timeZone: zone });
          return true;
        } catch {
          return false;
        }
      }, 'Use a valid IANA timezone.')
      .default('Asia/Kolkata'),
  })
  .parse(process.env);

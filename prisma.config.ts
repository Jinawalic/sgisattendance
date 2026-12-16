import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

for (const envPath of ['.env.local', '.env']) {
  if (existsSync(envPath)) {
    try {
      process.loadEnvFile?.(envPath);
    } catch {
      // Ignore if env file is already loaded or unreadable
    }
  }
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url:
      process.env.DATABASE_URL_UNPOOLED ||
      process.env.DATABASE_URL ||
      'postgresql://localhost:5432/postgres',
  },
});

import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  dialect: 'postgresql',
  schema: './server/db/esquema.ts',
  out: './server/db/migraciones',
  dbCredentials: { url: process.env.DATABASE_URL ?? 'postgres://localhost/almasana' },
})

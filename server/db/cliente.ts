import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import pg from 'pg'
import * as esquema from './esquema'

export type Db = ReturnType<typeof crearDb>['db']

/** Un solo pool por proceso. */
export function crearDb(url: string) {
  const pool = new pg.Pool({ connectionString: url, max: 10 })
  const db = drizzle(pool, { schema: esquema })
  return { db, pool }
}

export async function migrar(db: Db, carpeta: string) {
  await migrate(db, { migrationsFolder: carpeta })
}

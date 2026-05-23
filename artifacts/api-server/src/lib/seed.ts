import bcrypt from "bcryptjs";
import { db, pool, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./logger";

export async function createSessionTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS session (
      sid varchar NOT NULL,
      sess json NOT NULL,
      expire timestamp(6) NOT NULL,
      CONSTRAINT session_pkey PRIMARY KEY (sid) NOT DEFERRABLE INITIALLY IMMEDIATE
    );
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON session (expire);
  `);
  logger.info("Session table ready");
}

export async function seedAdminUser() {
  const existing = await db.select().from(usersTable).where(eq(usersTable.username, "MDPC-Ladder-Admin"));
  if (existing.length > 0) {
    logger.info("Admin user already exists, skipping seed");
    return;
  }

  const passwordHash = await bcrypt.hash("MDPC4me!", 12);
  await db.insert(usersTable).values({
    username: "MDPC-Ladder-Admin",
    passwordHash,
  });

  logger.info("Admin user seeded successfully");
}

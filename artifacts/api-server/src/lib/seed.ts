import bcrypt from "bcryptjs";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./logger";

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

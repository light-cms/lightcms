import { bigint, index, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "./auth.schema";

export const githubInstallation = pgTable(
  "github_installation",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    installationId: bigint("installation_id", { mode: "number" }).notNull(),
    accountLogin: text("account_login").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("github_installation_userId_idx").on(table.userId),
    primaryKey({
      columns: [table.installationId, table.userId],
      name: "github_installation_user_id_installation_id_pk",
    }),
  ],
);

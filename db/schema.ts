import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
export const stores = sqliteTable("stores", {
  id: text("id").primaryKey(),
  revision: integer("revision").notNull(),
  content: text("content").notNull(),
});

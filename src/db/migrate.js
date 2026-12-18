
const fs = require("fs");
const path = require("path");
const { query } = require("./pool");

async function migrateDatabase() {
  const schemaPath = path.join(__dirname, "schema.sql");
  const schema = fs.readFileSync(schemaPath, "utf8");

  if (!schema.trim()) {
    throw new Error("Database schema is empty.");
  }

  await query(schema);

  console.log("SHAHZAD MD database migration completed.");
}

module.exports = { migrateDatabase };

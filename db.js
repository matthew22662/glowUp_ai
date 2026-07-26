"use strict";

const { Pool } = require("pg");

async function createMemoryDatabase(nodeEnv, reason = "configured") {
  const { newDb } = require("pg-mem");
  const memory = newDb({ autoCreateForeignKeyIndices: true });
  const adapter = memory.adapters.createPg();
  const pool = new adapter.Pool();
  const mode = nodeEnv === "test" ? "memory-test" : reason === "fallback" ? "memory-fallback" : "memory-demo";
  return { pool, mode };
}

async function createDatabase(config) {
  if (config.useMemoryDatabase) {
    return createMemoryDatabase(config.nodeEnv);
  }

  const isLocal = /localhost|127\.0\.0\.1/i.test(config.databaseUrl);
  const pool = new Pool({
    connectionString: config.databaseUrl,
    ssl: config.isProduction && !isLocal ? { rejectUnauthorized: false } : false,
    max: config.databasePoolMax,
    connectionTimeoutMillis: 15000,
    idleTimeoutMillis: 30000,
    keepAlive: true
  });

  pool.on("error", (error) => {
    console.error(JSON.stringify({
      level: "error",
      event: "postgres_pool_error",
      message: error.message,
      code: error.code
    }));
  });

  try {
    await pool.query("SELECT 1");
    return { pool, mode: "postgres" };
  } catch (error) {
    try { await pool.end(); } catch {}
    if (config.requireDatabase) throw error;
    console.warn(JSON.stringify({
      level: "warn",
      event: "postgres_unavailable_memory_fallback",
      message: error?.message
    }));
    return createMemoryDatabase(config.nodeEnv, "fallback");
  }
}

async function withTransaction(pool, callback) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch {}
    throw error;
  } finally {
    client.release();
  }
}

module.exports = { createDatabase, createMemoryDatabase, withTransaction };

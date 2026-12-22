const prisma = require("../lib/prisma");

const MAX_RETRIES = 3;

async function nextCodeForPrefix(tx, prefix) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${prefix}))`;

  const latest = await tx.workOrder.findFirst({
    where: { code: { startsWith: prefix } },
    orderBy: { code: "desc" },
    select: { code: true },
  });

  let nextNumber = 1;
  if (latest) {
    const suffix = latest.code.slice(prefix.length);
    const parsed = Number.parseInt(suffix, 10);
    if (!Number.isNaN(parsed)) {
      nextNumber = parsed + 1;
    }
  }

  return `${prefix}${String(nextNumber).padStart(5, "0")}`;
}

async function insertWorkOrderWithCode(tx, data) {
  const year = new Date().getFullYear();
  const prefix = `WO-${year}-`;
  const code = await nextCodeForPrefix(tx, prefix);
  return tx.workOrder.create({ data: { ...data, code } });
}

async function createWorkOrderWithCode(data, db = prisma) {
  if (db !== prisma) {
    return insertWorkOrderWithCode(db, data);
  }

  let lastError;
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      return await prisma.$transaction((tx) => insertWorkOrderWithCode(tx, data));
    } catch (error) {
      lastError = error;
      if (error.code === "P2002" && attempt < MAX_RETRIES - 1) {
        continue;
      }
      throw error;
    }
  }

  throw lastError;
}

module.exports = { createWorkOrderWithCode };

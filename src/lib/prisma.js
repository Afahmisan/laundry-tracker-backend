import { PrismaClient } from '@prisma/client';

// Satu instance untuk seluruh aplikasi (connection pool dipakai bersama).
export const prisma = new PrismaClient();

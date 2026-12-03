import { Prisma } from './generated/prisma/client.js';

/**
 * Prisma P2002 = unique constraint violation on `index`. With a driver
 * adapter (adapter-pg) the index name is in
 * meta.driverAdapterError.cause.constraint.index.
 */
export function isUniqueViolation(error: unknown, index: string): boolean {
  if (
    !(error instanceof Prisma.PrismaClientKnownRequestError) ||
    error.code !== 'P2002'
  ) {
    return false;
  }
  const meta = error.meta as
    | { driverAdapterError?: { cause?: { constraint?: { index?: string } } } }
    | undefined;
  return meta?.driverAdapterError?.cause?.constraint?.index === index;
}

/** Prisma P2003 = foreign key violation (e.g. the referenced user was deleted). */
export function isForeignKeyViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2003'
  );
}

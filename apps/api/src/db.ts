import pg from 'pg';

export function createPool(connectionString: string, onError: (error: Error) => void): pg.Pool {
  const pool = new pg.Pool({ connectionString, max: 10 });
  // An idle client can lose its connection (e.g. DB restart). Without a listener
  // pg emits an unhandled 'error' event and crashes the process.
  pool.on('error', onError);
  return pool;
}

export async function isDatabaseReachable(pool: pg.Pool): Promise<boolean> {
  try {
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}

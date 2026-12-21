// Minimal in-process keyed mutex. Used to serialise booking/credit work for the same
// trainer or user inside this Node process. It is a first line of defence; the database
// itself remains the final authority (partial unique index on active trainer slots and
// conditional atomic updates), so correctness does not rely on this alone.
const tails = new Map();

export const withLocks = async (keys, fn) => {
  const sorted = [...new Set(keys)].sort(); // fixed order => no deadlocks
  const releases = [];
  try {
    for (const key of sorted) {
      const prev = tails.get(key) || Promise.resolve();
      let release;
      const mine = new Promise((r) => { release = r; });
      const chained = prev.then(() => mine);
      tails.set(key, chained);
      await prev;
      releases.push(() => {
        release();
        if (tails.get(key) === chained) tails.delete(key);
      });
    }
    return await fn();
  } finally {
    releases.reverse().forEach((r) => r());
  }
};

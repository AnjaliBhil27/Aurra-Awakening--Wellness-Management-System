// Minimal in-memory stand-in for the Mongoose operations used by attendanceCore. It mimics the MongoDB semantics
// that matter for these rules: null matches missing, $in/$nin/$ne/$lt/$lte/$gt/$gte, atomic conditional updates.
// LIMITATION: it is not MongoDB. It proves the orchestration logic, not the database driver.
const isNull = (v) => v === null || v === undefined;
const norm = (v) => (v instanceof Date ? v.getTime() : v);
const eq = (a, b) => (isNull(b) ? isNull(a) : norm(a) === norm(b));
const cmp = (a, b, f) => !isNull(a) && f(norm(a), norm(b));

const matchCond = (val, cond) => {
  if (cond && typeof cond === "object" && !(cond instanceof Date) && Object.keys(cond).some((k) => k.startsWith("$"))) {
    return Object.entries(cond).every(([op, x]) => {
      if (op === "$in") return x.some((y) => eq(val, y));
      if (op === "$nin") return !x.some((y) => eq(val, y));
      if (op === "$ne") return !eq(val, x);
      if (op === "$lt") return cmp(val, x, (a, b) => a < b);
      if (op === "$lte") return cmp(val, x, (a, b) => a <= b);
      if (op === "$gt") return cmp(val, x, (a, b) => a > b);
      if (op === "$gte") return cmp(val, x, (a, b) => a >= b);
      throw new Error(`fake store: unsupported operator ${op}`);
    });
  }
  return eq(val, cond);
};
const matches = (doc, filter) => Object.entries(filter).every(([k, c]) => matchCond(doc[k], c));
const clone = (o) => (o ? structuredClone(o) : o);

export class Collection {
  constructor(unique = []) { this.docs = []; this.unique = unique; this.seq = 0; }
  insert(doc) {
    const d = { _id: doc._id ?? `id${++this.seq}`, ...clone(doc) };
    for (const keys of this.unique) {
      if (this.docs.some((x) => keys.every((k) => eq(x[k], d[k])))) { const e = new Error("E11000 duplicate key"); e.code = 11000; throw e; }
    }
    this.docs.push(d);
    return clone(d);
  }
  async findById(id) { return clone(this.docs.find((d) => d._id === id)); }
  async findOne(f) { return clone(this.docs.find((d) => matches(d, f))); }
  async find(f = {}, _p, opts = {}) { return this.docs.filter((d) => matches(d, f)).slice(0, opts.limit || 1e9).map(clone); }
  _apply(d, u) {
    for (const [k, v] of Object.entries(u.$set || {})) d[k] = clone(v);
    for (const [k, v] of Object.entries(u.$inc || {})) d[k] = (d[k] || 0) + v;
    for (const k of Object.keys(u.$unset || {})) delete d[k];
  }
  async findOneAndUpdate(f, u, o = {}) {
    const d = this.docs.find((x) => matches(x, f));
    if (!d) return null;
    const before = clone(d); this._apply(d, u);
    return clone(o.new ? d : before);
  }
  async updateOne(f, u) {
    const d = this.docs.find((x) => matches(x, f));
    if (!d) return { matchedCount: 0, modifiedCount: 0 };
    this._apply(d, u);
    return { matchedCount: 1, modifiedCount: 1 };
  }
}

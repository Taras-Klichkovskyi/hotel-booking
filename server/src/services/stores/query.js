// Мінімальна реалізація фільтрів у стилі MongoDB для файлового сховища.
// Підтримка: рівність, $ne, $in, $lt, $lte, $gt, $gte, $or.
function matchValue(actual, cond) {
  if (cond !== null && typeof cond === 'object' && !Array.isArray(cond)) {
    return Object.entries(cond).every(([op, v]) => {
      switch (op) {
        case '$ne': return actual !== v;
        case '$in': return v.includes(actual);
        case '$lt': return actual < v;
        case '$lte': return actual <= v;
        case '$gt': return actual > v;
        case '$gte': return actual >= v;
        default: throw new Error(`Unsupported operator ${op}`);
      }
    });
  }
  return actual === cond;
}

export function matches(doc, filter = {}) {
  return Object.entries(filter).every(([key, cond]) =>
    key === '$or' ? cond.some((f) => matches(doc, f)) : matchValue(doc[key], cond),
  );
}

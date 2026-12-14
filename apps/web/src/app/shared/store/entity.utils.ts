export function sameEntityId(
  a: { id?: string; _id?: string },
  b: { id?: string; _id?: string },
): boolean {
  const idA = a.id || a._id;
  const idB = b.id || b._id;
  return Boolean(idA && idB && idA === idB);
}

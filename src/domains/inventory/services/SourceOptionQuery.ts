import mongoose from 'mongoose';
export function sourceOptionQuery(input: { page?: unknown; q?: unknown } = {}) {
  const page = Number(input.page || 1), q = input.q === undefined ? '' : input.q;
  if (!Number.isSafeInteger(page) || page < 1 || page > 100000 || typeof q !== 'string' || q.length > 150) throw Object.assign(new Error('Enter a valid source page and search of up to 150 characters'), { statusCode: 400 });
  const escaped = [...q.trim()].map(character => '\\^$.*+?()[]{}|'.includes(character) ? '\\' + character : character).join('');
  return { page, skip: (page - 1) * 100, filter: (fields: string[]) => {
    if (!q.trim()) return {};
    const alternatives: Record<string, unknown>[] = fields.map(field => ({ [field]: { $regex: escaped, $options: 'i' } }));
    if (mongoose.isValidObjectId(q.trim())) alternatives.push({ _id: new mongoose.Types.ObjectId(q.trim()) });
    return { $or: alternatives };
  } };
}

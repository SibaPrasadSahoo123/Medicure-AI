export async function paginate(model, filter, { page = 1, limit = 20, populate, sort } = {}) {
  const skip = (Number(page) - 1) * Number(limit);
  let q = model.find(filter).skip(skip).limit(Number(limit));
  if (populate) q = q.populate(populate);
  if (sort) q = q.sort(sort);
  const [items, total] = await Promise.all([q.exec(), model.countDocuments(filter)]);
  return {
    items,
    total,
    page: Number(page),
    limit: Number(limit),
    pages: Math.ceil(total / Number(limit)) || 0,
  };
}

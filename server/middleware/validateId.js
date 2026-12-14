import mongoose from 'mongoose';

export function validateId(req, res, next) {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ error: `Invalid id "${id}": it must be a 24-character hex ObjectId` });
  }
  next();
}
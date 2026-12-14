import mongoose from 'mongoose';
import User from '../models/User.js';
import { verifyToken } from '../tokens.js';

function unauthorized(res) {
  res.set('WWW-Authenticate', 'Bearer');
  return res.status(401).json({ error: 'Authentication required' });
}

export async function requireAuth(req, res, next) {
  const [scheme, token] = (req.get('Authorization') ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    return unauthorized(res);
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    return unauthorized(res);
  }

  if (!mongoose.isObjectIdOrHexString(payload.sub)) {
    return unauthorized(res);
  }

  try {
    const user = await User.findById(payload.sub);
    if (!user) {
      return unauthorized(res);
    }
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'You do not have permission to do this' });
    }
    next();
  };
}
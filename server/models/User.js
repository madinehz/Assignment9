import mongoose from 'mongoose';
import { toJSONTransform } from './toJSON.js';

export const ROLES = ['user', 'admin'];

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, 'email is required'],
      trim: true,
      lowercase: true,
      maxLength: [254, 'email must be at most 254 characters long'],
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'email must be a valid email address'],
      unique: true,
    },
    passwordHash: {
      type: String,
      required: [true, 'passwordHash is required'],
      select: false,
    },
    role: {
      type: String,
      enum: { values: ROLES, message: `role must be one of: ${ROLES.join(', ')}` },
      default: 'user',
    },
  },
  {
    timestamps: true,
    strict: true,
    toJSON: { transform: toJSONTransform },
  },
);

const User = mongoose.model('User', userSchema);

export default User;
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import Author from './models/Author.js';
import Book, { GENRES } from './models/Book.js';
import User from './models/User.js';
import { passwordProblem, hashPassword, checkPassword } from './passwords.js';
import { signToken } from './tokens.js';
import { requestLogger } from './middleware/requestLogger.js';
import { validateId } from './middleware/validateId.js';
import { requireAuth, requireRole } from './middleware/auth.js';

const PORT = process.env.PORT || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error('JWT_SECRET is missing or shorter than 32 characters. Set it in server/.env.');
  process.exit(1);
}

const app = express();

app.use(requestLogger);

app.use(cors({ origin: CLIENT_ORIGIN, exposedHeaders: ['X-Total-Count', 'Location'] }));
app.use(express.json());

const BOOK_FIELDS = ['title', 'author', 'year', 'genre', 'read', 'rating', 'tags'];
const AUTHOR_FIELDS = ['name', 'born'];
const SORT_FIELDS = ['title', 'year', 'rating', 'createdAt'];

function pick(body, fields) {
  const source = typeof body === 'object' && body !== null && !Array.isArray(body) ? body : {};
  return Object.fromEntries(Object.entries(source).filter(([key]) => fields.includes(key)));
}

function notFound(res, what, id) {
  return res.status(404).json({ error: `${what} with id ${id} not found` });
}

async function checkAuthorExists(authorId) {
  if (!mongoose.isObjectIdOrHexString(authorId)) {
    return `author must be the id of an existing author ("${authorId}" is not a valid id)`;
  }
  const exists = await Author.exists({ _id: authorId });
  return exists ? null : `author with id ${authorId} does not exist`;
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function translateDbError(err) {
  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => e.message);
    return { status: 400, body: { error: 'Validation failed', details } };
  }
  if (err instanceof mongoose.Error.CastError) {
    return { status: 400, body: { error: `Invalid value "${err.value}" for ${err.path}` } };
  }
  if (err && err.code === 11000) {
    const fields = Object.keys(err.keyPattern ?? {});
    let message = 'This item already exists';
    if (fields.includes('title')) message = 'A book with this title by this author already exists';
    if (fields.includes('name')) message = 'An author with this name already exists';
    if (fields.includes('email')) message = 'An account with this email already exists';
    return { status: 409, body: { error: message } };
  }
  return null;
}

function validateListQuery(query) {
  const known = ['genre', 'read', 'author', 'tag', 'q', 'sort', 'order', 'limit', 'page'];
  for (const key of known) {
    if (Array.isArray(query[key])) {
      return { error: `Query parameter "${key}" must not be repeated` };
    }
  }

  const filter = {};
  const options = { sort: 'createdAt', order: 'asc', limit: 10, page: 1 };

  if (query.genre !== undefined) {
    if (!GENRES.includes(query.genre)) {
      return { error: `genre must be one of: ${GENRES.join(', ')}` };
    }
    filter.genre = query.genre;
  }

  if (query.read !== undefined) {
    if (query.read !== 'true' && query.read !== 'false') {
      return { error: 'read must be "true" or "false"' };
    }
    filter.read = query.read === 'true';
  }

  if (query.author !== undefined) {
    if (!mongoose.isObjectIdOrHexString(query.author)) {
      return { error: 'author must be a valid author id' };
    }
    filter.author = query.author;
  }

  if (query.tag !== undefined) {
    const tag = String(query.tag).trim().toLowerCase();
    if (tag.length < 1 || tag.length > 20) {
      return { error: 'tag must be 1 to 20 characters long' };
    }
    filter.tags = tag;
  }

  if (query.q !== undefined) {
    const q = String(query.q).trim();
    if (q.length > 100) {
      return { error: 'q must be at most 100 characters long' };
    }
    if (q !== '') {
      filter.title = { $regex: escapeRegex(q), $options: 'i' };
    }
  }

  if (query.sort !== undefined) {
    if (!SORT_FIELDS.includes(query.sort)) {
      return { error: `sort must be one of: ${SORT_FIELDS.join(', ')}` };
    }
    options.sort = query.sort;
  }

  if (query.order !== undefined) {
    if (query.order !== 'asc' && query.order !== 'desc') {
      return { error: 'order must be "asc" or "desc"' };
    }
    options.order = query.order;
  }

  if (query.limit !== undefined) {
    const limit = Number(query.limit);
    if (!/^\d+$/.test(query.limit) || limit < 1 || limit > 50) {
      return { error: 'limit must be an integer from 1 to 50' };
    }
    options.limit = limit;
  }

  if (query.page !== undefined) {
    const page = Number(query.page);
    if (!/^\d+$/.test(query.page) || page < 1) {
      return { error: 'page must be a positive integer' };
    }
    options.page = page;
  }

  return { filter, options };
}

app.post('/api/auth/register', async (req, res) => {
  const { email, password } = req.body ?? {};

  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'email and password must be strings' });
  }

  const problem = passwordProblem(password);
  if (problem) {
    return res.status(400).json({ error: 'Validation failed', details: [problem] });
  }

  const user = new User({ email, passwordHash: await hashPassword(password) });
  await user.save();
  res.status(201).json(user);
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body ?? {};

  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'email and password must be strings' });
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
  const passwordMatches = await checkPassword(password, user?.passwordHash);

  if (!user || !passwordMatches) {
    res.set('WWW-Authenticate', 'Bearer');
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  res.json({ token: signToken(user), user });
});

app.use(['/api/me', '/api/books', '/api/authors', '/api/stats'], requireAuth);

app.get('/api/me', (req, res) => {
  res.json(req.user);
});

app.get('/api/authors', async (req, res) => {
  const authors = await Author.find().sort({ name: 1 }).collation({ locale: 'en' });
  res.json(authors);
});

app.get('/api/authors/:id', validateId, async (req, res) => {
  const { id } = req.params;

  const author = await Author.findById(id);
  if (!author) {
    return notFound(res, 'Author', id);
  }
  res.json(author);
});

app.post('/api/authors', async (req, res) => {
  const author = new Author(pick(req.body, AUTHOR_FIELDS));
  await author.save();
  res.status(201).location(`/api/authors/${author.id}`).json(author);
});

app.patch('/api/authors/:id', requireRole('admin'), validateId, async (req, res) => {
  const { id } = req.params;

  const author = await Author.findById(id);
  if (!author) {
    return notFound(res, 'Author', id);
  }
  author.set(pick(req.body, AUTHOR_FIELDS));
  await author.save();
  res.json(author);
});

app.delete('/api/authors/:id', requireRole('admin'), validateId, async (req, res) => {
  const { id } = req.params;

  const author = await Author.findById(id);
  if (!author) {
    return notFound(res, 'Author', id);
  }

  const bookCount = await Book.countDocuments({ author: id });
  if (bookCount > 0) {
    return res.status(409).json({
      error: `Cannot delete author "${author.name}": they still have ${bookCount} book(s)`,
    });
  }

  await author.deleteOne();
  res.status(204).end();
});

app.get('/api/books', async (req, res) => {
  const { error, filter, options } = validateListQuery(req.query);
  if (error) {
    return res.status(400).json({ error });
  }

  filter.owner = req.user._id;
  const direction = options.order === 'desc' ? -1 : 1;
  const skip = (options.page - 1) * options.limit;

  const [books, total] = await Promise.all([
    Book.find(filter)
      .sort({ [options.sort]: direction, _id: direction })
      .collation({ locale: 'en' })
      .skip(skip)
      .limit(options.limit)
      .populate('author', 'name'),
    Book.countDocuments(filter),
  ]);

  res.set('X-Total-Count', String(total));
  res.json(books);
});

app.get('/api/books/:id', validateId, async (req, res) => {
  const { id } = req.params;

  const book = await Book.findOne({ _id: id, owner: req.user._id }).populate('author', 'name');
  if (!book) {
    return notFound(res, 'Book', id);
  }
  res.json(book);
});

app.post('/api/books', async (req, res) => {
  const fields = pick(req.body, BOOK_FIELDS);

  if (fields.author !== undefined) {
    const authorError = await checkAuthorExists(fields.author);
    if (authorError) {
      return res.status(400).json({ error: authorError });
    }
  }

  const book = new Book({ ...fields, owner: req.user._id });
  await book.save();
  await book.populate('author', 'name');
  res.status(201).location(`/api/books/${book.id}`).json(book);
});

app.put('/api/books/:id', validateId, async (req, res) => {
  const { id } = req.params;

  const book = await Book.findOne({ _id: id, owner: req.user._id });
  if (!book) {
    return notFound(res, 'Book', id);
  }

  const fields = pick(req.body, BOOK_FIELDS);
  if (fields.author !== undefined) {
    const authorError = await checkAuthorExists(fields.author);
    if (authorError) {
      return res.status(400).json({ error: authorError });
    }
  }

  book.title = fields.title;
  book.author = fields.author;
  book.year = fields.year;
  book.genre = fields.genre ?? 'other';
  book.read = fields.read ?? false;
  book.rating = fields.rating ?? null;
  book.tags = fields.tags ?? [];
  await book.save();
  await book.populate('author', 'name');
  res.json(book);
});

app.patch('/api/books/:id', validateId, async (req, res) => {
  const { id } = req.params;

  const book = await Book.findOne({ _id: id, owner: req.user._id });
  if (!book) {
    return notFound(res, 'Book', id);
  }

  const fields = pick(req.body, BOOK_FIELDS);
  if (Object.keys(fields).length === 0) {
    return res
      .status(400)
      .json({ error: `PATCH body must contain at least one of: ${BOOK_FIELDS.join(', ')}` });
  }
  if (fields.author !== undefined) {
    const authorError = await checkAuthorExists(fields.author);
    if (authorError) {
      return res.status(400).json({ error: authorError });
    }
  }

  book.set(fields);
  await book.save();
  await book.populate('author', 'name');
  res.json(book);
});

app.delete('/api/books/:id', validateId, async (req, res) => {
  const { id } = req.params;

  const book = await Book.findOneAndDelete({ _id: id, owner: req.user._id });
  if (!book) {
    return notFound(res, 'Book', id);
  }
  res.status(204).end();
});

app.get('/api/stats', async (req, res) => {
  const [totals, genres] = await Promise.all([
    Book.aggregate([
      { $match: { owner: req.user._id } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          read: { $sum: { $cond: ['$read', 1, 0] } },
          averageRating: { $avg: '$rating' },
        },
      },
    ]),
    Book.aggregate([
      { $match: { owner: req.user._id } },
      { $group: { _id: '$genre', count: { $sum: 1 } } },
    ]),
  ]);

  const summary = totals[0] ?? { total: 0, read: 0, averageRating: null };
  const averageRating =
    summary.averageRating === null ? null : Math.round(summary.averageRating * 10) / 10;

  res.json({
    total: summary.total,
    read: summary.read,
    unread: summary.total - summary.read,
    averageRating,
    byGenre: Object.fromEntries(genres.map((g) => [g._id, g.count])),
  });
});

app.get('/api/crash', async () => {
  throw new Error('Deliberate crash to test the error middleware');
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON in request body' });
  }

  const translated = translateDbError(err);
  if (translated) {
    return res.status(translated.status).json(translated.body);
  }

  console.error(err);

  if (res.headersSent) {
    return next(err);
  }
  res.status(500).json({ error: 'Something went wrong' });
});

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 3000 });
  await Promise.all([Author.init(), Book.init(), User.init()]);
  console.log('Connected to MongoDB');
} catch (err) {
  console.error(`Could not connect to MongoDB: ${err.message}`);
  console.error('Is the database running? Try: docker compose up -d');
  process.exit(1);
}

app.listen(PORT, (error) => {
  if (error) {
    throw error;
  }
  console.log(`API listening on http://localhost:${PORT}`);
  console.log(`CORS allowed origin: ${CLIENT_ORIGIN}`);
});
import mongoose from 'mongoose';
import Author from './models/Author.js';
import Book from './models/Book.js';
import User from './models/User.js';
import { passwordProblem, hashPassword } from './passwords.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';
const SEED_PASSWORD = process.env.SEED_PASSWORD;

const users = [
  { email: 'alice@example.com', role: 'user' },
  { email: 'bob@example.com', role: 'user' },
  { email: 'admin@example.com', role: 'admin' },
];

const authors = [
  { name: 'J.R.R. Tolkien', born: 1892 },
  { name: 'George Orwell', born: 1903 },
  { name: 'Yuval Noah Harari', born: 1976 },
  { name: 'Carl Sagan', born: 1934 },
  { name: 'Frank Herbert', born: 1920 },
];

const books = [
  { owner: 'alice@example.com', title: 'The Hobbit', author: 'J.R.R. Tolkien', year: 1937, genre: 'fantasy', read: true, rating: 5, tags: ['classic', 'adventure'] },
  { owner: 'alice@example.com', title: 'The Lord of the Rings', author: 'J.R.R. Tolkien', year: 1954, genre: 'fantasy', read: false },
  { owner: 'alice@example.com', title: '1984', author: 'George Orwell', year: 1949, genre: 'fiction', read: true, rating: 4, tags: ['dystopia', 'classic'] },
  { owner: 'alice@example.com', title: 'Cosmos', author: 'Carl Sagan', year: 1980, genre: 'science', read: true, rating: 4, tags: ['space', 'astronomy'] },
  { owner: 'alice@example.com', title: 'Dune', author: 'Frank Herbert', year: 1965, genre: 'fiction', read: true, rating: 5, tags: ['space', 'classic'] },
  { owner: 'bob@example.com', title: 'Animal Farm', author: 'George Orwell', year: 1945, genre: 'fiction', read: true },
  { owner: 'bob@example.com', title: 'Sapiens', author: 'Yuval Noah Harari', year: 2011, genre: 'history', read: true, rating: 3, tags: ['humanity'] },
  { owner: 'bob@example.com', title: 'Homo Deus', author: 'Yuval Noah Harari', year: 2015, genre: 'history', read: false },
  { owner: 'bob@example.com', title: 'Pale Blue Dot', author: 'Carl Sagan', year: 1994, genre: 'science', read: false },
  { owner: 'bob@example.com', title: 'Dune', author: 'Frank Herbert', year: 1965, genre: 'fiction', read: false, tags: ['to-read'] },
];

async function seed() {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 3000 });
  await Promise.all([Author.syncIndexes(), Book.syncIndexes(), User.syncIndexes()]);

  await Book.deleteMany({});
  await Author.deleteMany({});
  await User.deleteMany({});

  const passwordHash = await hashPassword(SEED_PASSWORD);
  const createdUsers = await User.insertMany(users.map((user) => ({ ...user, passwordHash })));
  const userIdByEmail = new Map(createdUsers.map((user) => [user.email, user._id]));

  const createdAuthors = await Author.insertMany(authors);
  const authorIdByName = new Map(createdAuthors.map((author) => [author.name, author._id]));

  const createdBooks = await Book.insertMany(
    books.map((book) => ({
      ...book,
      owner: userIdByEmail.get(book.owner),
      author: authorIdByName.get(book.author),
    })),
  );

  console.log(
    `Seeded ${createdUsers.length} users, ${createdAuthors.length} authors and ${createdBooks.length} books.`,
  );
  console.log(`Users: ${users.map((user) => `${user.email} (${user.role})`).join(', ')}`);
}

const problem = SEED_PASSWORD ? passwordProblem(SEED_PASSWORD) : 'it is missing';
if (problem) {
  console.error(`SEED_PASSWORD is not usable: ${problem}. Set it in server/.env.`);
  process.exit(1);
}

try {
  await seed();
} catch (err) {
  console.error('Seeding failed:', err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
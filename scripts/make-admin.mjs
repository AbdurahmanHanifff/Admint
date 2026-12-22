import pg from 'pg';
const email = process.argv[2]?.trim().toLowerCase();
if (!email || !process.env.DATABASE_URL) throw new Error('Usage: DATABASE_URL=... npm run make-admin -- you@example.com');
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const r = await db.query("UPDATE users SET role='admin' WHERE email=$1", [email]);
await db.end();
if (!r.rowCount) throw new Error('No account with that email. Sign up first.');
console.log(`${email} is now an admin`);

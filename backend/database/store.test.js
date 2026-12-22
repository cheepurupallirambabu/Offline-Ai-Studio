import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { closeDbForTests } from './db.js';
import { redactMongoUri } from './mongoDb.js';
import { getDatabaseStatus, initDatabase } from './store.js';

describe('database store and MongoDB URI redaction', () => {
  it('masks credentials in MongoDB connection strings', () => {
    const uri = 'mongodb+srv://demo_user:superSecret123@cluster0.example.mongodb.net/?retryWrites=true';
    const redacted = redactMongoUri(uri);
    expect(redacted).not.toContain('superSecret123');
    expect(redacted).toContain('mongodb+srv://demo_user:***@cluster0.example.mongodb.net/');
  });

  it('uses local SQLite cleanly when MONGODB_URI is not configured', async () => {
    const prevUri = process.env.MONGODB_URI;
    const prevDbPath = process.env.SQLITE_DB_PATH;
    const testDb = './data/_store-test.db';
    delete process.env.MONGODB_URI;
    process.env.SQLITE_DB_PATH = testDb;
    try {
      const status = await initDatabase();
      expect(status.backend).toBe('sqlite');
      expect(getDatabaseStatus().backend).toBe('sqlite');
    } finally {
      closeDbForTests();
      for (const suffix of ['', '-shm', '-wal']) {
        try {
          if (fs.existsSync(`${testDb}${suffix}`)) fs.unlinkSync(`${testDb}${suffix}`);
        } catch {
          // ignore
        }
      }
      if (prevUri !== undefined) process.env.MONGODB_URI = prevUri;
      else delete process.env.MONGODB_URI;
      if (prevDbPath !== undefined) process.env.SQLITE_DB_PATH = prevDbPath;
      else delete process.env.SQLITE_DB_PATH;
    }
  });
});

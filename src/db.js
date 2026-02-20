const path = require('path');
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');

const dbPath = path.join(__dirname, '..', 'data', 'sage.db');
const db = new Database(dbPath);

db.pragma('journal_mode = WAL');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  username TEXT UNIQUE,
  password_hash TEXT NOT NULL,
  team_name TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  full_name TEXT,
  birth_date TEXT,
  school_name TEXT,
  role TEXT NOT NULL DEFAULT 'participant',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL,
  author_id INTEGER,
  FOREIGN KEY(author_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  team_name TEXT NOT NULL,
  business_name TEXT NOT NULL,
  school_name TEXT NOT NULL,
  representative_name TEXT,
  contact_email TEXT,
  document_summary TEXT NOT NULL,
  business_plan_file_path TEXT,
  business_plan_original_name TEXT,
  business_plan_mime_type TEXT,
  file_path TEXT NOT NULL,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  consent_file_path TEXT,
  consent_original_name TEXT,
  consent_mime_type TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY(user_id) REFERENCES users(id)
);
`);

function ensureUserColumns() {
  const columns = db.prepare('PRAGMA table_info(users)').all();
  const hasColumn = (name) => columns.some((column) => column.name === name);

  if (!hasColumn('username')) {
    db.exec('ALTER TABLE users ADD COLUMN username TEXT');
  }
  if (!hasColumn('full_name')) {
    db.exec('ALTER TABLE users ADD COLUMN full_name TEXT');
  }
  if (!hasColumn('birth_date')) {
    db.exec('ALTER TABLE users ADD COLUMN birth_date TEXT');
  }
  if (!hasColumn('school_name')) {
    db.exec('ALTER TABLE users ADD COLUMN school_name TEXT');
  }

  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_unique ON users(username)');
}

ensureUserColumns();

function ensureSubmissionColumns() {
  const columns = db.prepare('PRAGMA table_info(submissions)').all();
  const hasColumn = (name) => columns.some((column) => column.name === name);

  if (!hasColumn('representative_name')) {
    db.exec('ALTER TABLE submissions ADD COLUMN representative_name TEXT');
  }
  if (!hasColumn('contact_email')) {
    db.exec('ALTER TABLE submissions ADD COLUMN contact_email TEXT');
  }
  if (!hasColumn('consent_file_path')) {
    db.exec('ALTER TABLE submissions ADD COLUMN consent_file_path TEXT');
  }
  if (!hasColumn('consent_original_name')) {
    db.exec('ALTER TABLE submissions ADD COLUMN consent_original_name TEXT');
  }
  if (!hasColumn('consent_mime_type')) {
    db.exec('ALTER TABLE submissions ADD COLUMN consent_mime_type TEXT');
  }
  if (!hasColumn('business_plan_file_path')) {
    db.exec('ALTER TABLE submissions ADD COLUMN business_plan_file_path TEXT');
  }
  if (!hasColumn('business_plan_original_name')) {
    db.exec('ALTER TABLE submissions ADD COLUMN business_plan_original_name TEXT');
  }
  if (!hasColumn('business_plan_mime_type')) {
    db.exec('ALTER TABLE submissions ADD COLUMN business_plan_mime_type TEXT');
  }
}

ensureSubmissionColumns();

function initializeDatabase({ adminEmail, adminPassword }) {
  const existingAdmin = db
    .prepare('SELECT id FROM users WHERE email = ? LIMIT 1')
    .get(adminEmail);

  if (!existingAdmin) {
    const now = new Date().toISOString();
    const passwordHash = bcrypt.hashSync(adminPassword, 12);
    db.prepare(
      `
      INSERT INTO users (
        email, username, password_hash, team_name, contact_name, full_name, birth_date, school_name, role, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'admin', ?)
    `
    ).run(
      adminEmail,
      'admin',
      passwordHash,
      'SAGE KOREA 운영팀',
      '관리자',
      '관리자',
      '',
      'SAGE KOREA',
      now
    );
  }

  const noticeCount = db.prepare('SELECT COUNT(*) AS count FROM notices').get().count;
  if (noticeCount === 0) {
    const now = new Date().toISOString();
    const adminId = db
      .prepare('SELECT id FROM users WHERE email = ? LIMIT 1')
      .get(adminEmail)?.id;

    const seedNotices = [
      {
        title: '2026 SAGE 월드컵 한국대표 선발전 안내',
        content:
          '대회 참가 신청 및 1차 서류 접수가 시작되었습니다. 팀 계정 생성 후 대시보드에서 1차 서류를 업로드해 주세요.'
      },
      {
        title: '1차 서류 접수 마감 일정',
        content:
          '1차 서류 접수 마감은 2026년 5월 15일 오후 10시입니다. 마감 직전 업로드 혼잡이 예상되므로 사전 제출을 권장합니다.'
      }
    ];

    const insertNotice = db.prepare(
      'INSERT INTO notices (title, content, created_at, author_id) VALUES (?, ?, ?, ?)'
    );

    const transaction = db.transaction((items) => {
      items.forEach((item) => {
        insertNotice.run(item.title, item.content, now, adminId || null);
      });
    });

    transaction(seedNotices);
  }
}

module.exports = {
  db,
  initializeDatabase
};

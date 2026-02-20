require('dotenv').config();

const fs = require('fs');
const path = require('path');
const express = require('express');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);
const bcrypt = require('bcryptjs');
const multer = require('multer');
const dayjs = require('dayjs');
const nodemailer = require('nodemailer');

const { db, initializeDatabase } = require('./db');
const { requireAuth, requireAdmin } = require('./middleware-auth');

const app = express();
const PORT = Number(process.env.PORT || 3000);

const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const adminEmail = process.env.ADMIN_EMAIL || 'admin@sagekorea.org';
const adminPassword = process.env.ADMIN_PASSWORD || 'ChangeMe123!';
initializeDatabase({ adminEmail, adminPassword });

function parseBoolean(value, fallback = false) {
  if (typeof value !== 'string') return fallback;
  return value.trim().toLowerCase() === 'true';
}

const emailRecipient = process.env.SUBMISSION_NOTIFY_EMAIL || 'sagesouthkorea@naver.com';

function getMailerTransport() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = parseBoolean(process.env.SMTP_SECURE, port === 465);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass }
  });
}

async function sendSubmissionEmail({
  user,
  teamName,
  businessName,
  representativeName,
  contactEmail,
  businessPlanFile,
  applicationFile,
  consentFile,
  submittedAt
}) {
  const transport = getMailerTransport();
  if (!transport) {
    return { sent: false, reason: 'missing_smtp_config' };
  }

  const submittedAtText = dayjs(submittedAt).format('YYYY-MM-DD HH:mm:ss');
  const fromAddress = process.env.MAIL_FROM || process.env.SMTP_USER;

  await transport.sendMail({
    from: fromAddress,
    to: emailRecipient,
    subject: `[SAGE KOREA] 1차 서류 제출 - ${teamName}`,
    text: [
      '새로운 1차 서류 제출이 접수되었습니다.',
      '',
      `제출일시: ${submittedAtText}`,
      `계정 이메일: ${user.email || '-'}`,
      `아이디: ${user.username || '-'}`,
      `대표자 이름: ${representativeName}`,
      `대표자 이메일: ${contactEmail}`,
      '',
      `팀명: ${teamName}`,
      `사업명: ${businessName}`
    ].join('\n'),
    attachments: [
      {
        filename: businessPlanFile.originalname,
        path: businessPlanFile.path,
        contentType: businessPlanFile.mimetype
      },
      {
        filename: applicationFile.originalname,
        path: applicationFile.path,
        contentType: applicationFile.mimetype
      },
      {
        filename: consentFile.originalname,
        path: consentFile.path,
        contentType: consentFile.mimetype
      }
    ]
  });

  return { sent: true };
}

if (!process.env.ADMIN_PASSWORD) {
  console.warn('[WARN] ADMIN_PASSWORD is not set. Default admin password is active.');
}

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, '..', 'public')));

app.use(
  session({
    store: new SQLiteStore({
      db: 'sessions.sqlite',
      dir: path.join(__dirname, '..', 'data')
    }),
    secret: process.env.SESSION_SECRET || 'sage-korea-change-this-secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 1000 * 60 * 60 * 8,
      sameSite: 'lax'
    }
  })
);

app.use((req, res, next) => {
  res.locals.currentUser = req.session.user || null;
  res.locals.flash = req.session.flash || null;
  res.locals.dayjs = dayjs;
  delete req.session.flash;
  next();
});

const allowedMimeTypes = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/haansofthwp',
  'application/x-hwp'
]);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadsDir),
    filename: (_req, file, cb) => {
      const safeExt = path.extname(file.originalname).toLowerCase();
      const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2)}${safeExt}`;
      cb(null, uniqueName);
    }
  }),
  limits: {
    fileSize: 25 * 1024 * 1024
  },
  fileFilter: (_req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const allowedExtensions = new Set(['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.hwp', '.hwpx']);
    if (allowedMimeTypes.has(file.mimetype) || allowedExtensions.has(extension)) {
      return cb(null, true);
    }
    return cb(new Error('지원하지 않는 파일 형식입니다.'));
  }
});

app.get('/', (req, res) => {
  const notices = db
    .prepare('SELECT id, title, content, created_at FROM notices ORDER BY created_at DESC LIMIT 3')
    .all();

  const teamCount = db
    .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'participant'")
    .get().count;
  const submissionCount = db.prepare('SELECT COUNT(*) AS count FROM submissions').get().count;

  return res.render('home', {
    notices,
    stats: { teamCount, submissionCount }
  });
});

app.get('/about', (_req, res) => {
  return res.render('about');
});

app.get('/rules', (_req, res) => {
  return res.render('rules');
});

app.get('/rules/world-cup', (_req, res) => {
  return res.render('rules-world-cup');
});

app.get('/rules/korea-selection', (_req, res) => {
  return res.render('rules-korea-selection');
});

app.get('/terms', (_req, res) => {
  return res.render('terms');
});

app.get('/privacy', (_req, res) => {
  return res.render('privacy');
});

app.get('/accessibility', (_req, res) => {
  return res.render('accessibility');
});

app.get('/notices', (_req, res) => {
  const notices = db
    .prepare('SELECT id, title, content, created_at FROM notices ORDER BY created_at DESC')
    .all();
  return res.render('notices', { notices });
});

app.get('/notices/:id', (req, res) => {
  const noticeId = Number(req.params.id);
  const notice = db
    .prepare(
      `
      SELECT n.id, n.title, n.content, n.created_at, u.team_name AS author_name
      FROM notices n
      LEFT JOIN users u ON u.id = n.author_id
      WHERE n.id = ?
    `
    )
    .get(noticeId);

  if (!notice) {
    return res.status(404).render('404');
  }

  return res.render('notice-detail', { notice });
});

app.get('/signup', (req, res) => {
  if (req.session.user) {
    return res.redirect('/dashboard');
  }
  return res.render('signup');
});

app.post('/signup', (req, res) => {
  const emailRaw = req.body.email;
  const fullNameRaw = req.body.fullName || req.body.full_name || req.body.name;
  const birthDateRaw = req.body.birthDate || req.body.birth_date || req.body.date_of_birth;
  const schoolNameRaw = req.body.schoolName || req.body.school_name || req.body.school;
  const usernameRaw = req.body.username || req.body.user_id;
  const passwordRaw = req.body.password || req.body.password1;
  const passwordConfirmRaw = req.body.passwordConfirm || req.body.password2 || passwordRaw;

  const normalizedEmail = emailRaw?.trim().toLowerCase();
  const normalizedUsername = usernameRaw?.trim().toLowerCase();
  const normalizedFullName = fullNameRaw?.trim();
  const normalizedBirthDate = birthDateRaw?.trim();
  const normalizedSchoolName = schoolNameRaw?.trim();
  const normalizedPassword = passwordRaw?.trim();

  const missingFields = [];
  if (!normalizedEmail) missingFields.push('이메일');
  if (!normalizedFullName) missingFields.push('이름');
  if (!normalizedBirthDate) missingFields.push('생년월일');
  if (!normalizedSchoolName) missingFields.push('학교');
  if (!normalizedUsername) missingFields.push('아이디');
  if (!normalizedPassword) missingFields.push('비밀번호');

  if (missingFields.length > 0) {
    req.session.flash = {
      type: 'error',
      text: `다음 항목을 입력해 주세요: ${missingFields.join(', ')}`
    };
    return res.redirect('/signup');
  }

  if (!/^[a-zA-Z0-9._-]{4,20}$/.test(normalizedUsername)) {
    req.session.flash = {
      type: 'error',
      text: '아이디는 영문/숫자/._- 조합 4~20자로 입력해 주세요.'
    };
    return res.redirect('/signup');
  }

  if (normalizedPassword.length < 8) {
    req.session.flash = { type: 'error', text: '비밀번호는 8자 이상이어야 합니다.' };
    return res.redirect('/signup');
  }

  if (normalizedPassword !== passwordConfirmRaw?.trim()) {
    req.session.flash = { type: 'error', text: '비밀번호 확인이 일치하지 않습니다.' };
    return res.redirect('/signup');
  }

  const normalizedBirthDateForDb = (() => {
    const yyyyMmDd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(normalizedBirthDate);
    if (yyyyMmDd) return normalizedBirthDate;

    const mmDdYyyy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(normalizedBirthDate);
    if (!mmDdYyyy) return null;

    const mm = mmDdYyyy[1].padStart(2, '0');
    const dd = mmDdYyyy[2].padStart(2, '0');
    const yyyy = mmDdYyyy[3];
    return `${yyyy}-${mm}-${dd}`;
  })();

  if (!normalizedBirthDateForDb) {
    req.session.flash = { type: 'error', text: '생년월일 형식이 올바르지 않습니다. (YYYY-MM-DD)' };
    return res.redirect('/signup');
  }

  const birthDateAsDayjs = dayjs(normalizedBirthDateForDb);
  if (!birthDateAsDayjs.isValid()) {
    req.session.flash = { type: 'error', text: '생년월일이 유효하지 않습니다.' };
    return res.redirect('/signup');
  }

  if (!birthDateAsDayjs.isBefore(dayjs(), 'day')) {
    req.session.flash = { type: 'error', text: '생년월일은 오늘 이전 날짜여야 합니다.' };
    return res.redirect('/signup');
  }

  const existingUser = db
    .prepare('SELECT id FROM users WHERE email = ? LIMIT 1')
    .get(normalizedEmail);

  if (existingUser) {
    req.session.flash = { type: 'error', text: '이미 가입된 이메일입니다.' };
    return res.redirect('/signup');
  }

  const existingUsername = db
    .prepare('SELECT id FROM users WHERE username = ? LIMIT 1')
    .get(normalizedUsername);

  if (existingUsername) {
    req.session.flash = { type: 'error', text: '이미 사용 중인 아이디입니다.' };
    return res.redirect('/signup');
  }

  const now = new Date().toISOString();
  const passwordHash = bcrypt.hashSync(normalizedPassword, 12);

  db.prepare(
    `
    INSERT INTO users (
      email, username, password_hash, team_name, contact_name, full_name, birth_date, school_name, role, created_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'participant', ?)
  `
  ).run(
    normalizedEmail,
    normalizedUsername,
    passwordHash,
    normalizedSchoolName,
    normalizedFullName,
    normalizedFullName,
    normalizedBirthDateForDb,
    normalizedSchoolName,
    now
  );

  req.session.flash = { type: 'success', text: '회원가입이 완료되었습니다. 로그인해 주세요.' };
  return res.redirect('/login');
});

app.get('/login', (req, res) => {
  if (req.session.user) {
    return res.redirect('/');
  }
  return res.render('login');
});

app.post('/login', (req, res) => {
  const { identifier, password } = req.body;
  const normalizedIdentifier = identifier?.trim().toLowerCase();

  if (!normalizedIdentifier || !password) {
    req.session.flash = { type: 'error', text: '아이디(또는 이메일)와 비밀번호를 입력해 주세요.' };
    return res.redirect('/login');
  }

  const user = db
    .prepare(
      `
      SELECT id, email, username, password_hash, team_name, contact_name, full_name, school_name, role
      FROM users
      WHERE username = ? OR email = ?
      LIMIT 1
    `
    )
    .get(normalizedIdentifier, normalizedIdentifier);

  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    req.session.flash = { type: 'error', text: '로그인 정보가 올바르지 않습니다.' };
    return res.redirect('/login');
  }

  req.session.user = {
    id: user.id,
    email: user.email,
    username: user.username,
    teamName: user.team_name,
    contactName: user.contact_name,
    fullName: user.full_name || user.contact_name,
    schoolName: user.school_name || user.team_name,
    role: user.role
  };

  return res.redirect('/');
});

app.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/');
  });
});

app.get('/dashboard', requireAuth, (req, res) => {
  const mySubmissions = db
    .prepare(
      `
      SELECT
        id,
        team_name,
        business_name,
        representative_name,
        contact_email,
        business_plan_original_name,
        original_name,
        consent_original_name,
        created_at
      FROM submissions
      WHERE user_id = ?
      ORDER BY created_at DESC
    `
    )
    .all(req.session.user.id);

  return res.render('dashboard', { mySubmissions });
});

app.post('/submissions', requireAuth, (req, res) => {
  upload.fields([
    { name: 'businessPlanFile', maxCount: 1 },
    { name: 'applicationFormFile', maxCount: 1 },
    { name: 'consentFormFile', maxCount: 1 }
  ])(req, res, async (error) => {
    if (error) {
      req.session.flash = { type: 'error', text: error.message };
      return res.redirect('/dashboard');
    }

    const {
      teamName,
      businessName,
      representativeName,
      contactEmail
    } = req.body;
    const businessPlanFile = req.files?.businessPlanFile?.[0];
    const applicationFile = req.files?.applicationFormFile?.[0];
    const consentFile = req.files?.consentFormFile?.[0];
    const uploadedFiles = [businessPlanFile, applicationFile, consentFile].filter(Boolean);
    const removeUploadedFiles = () => {
      uploadedFiles.forEach((file) => {
        if (file.path && fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
      });
    };

    if (
      !teamName ||
      !businessName ||
      !representativeName ||
      !contactEmail ||
      !businessPlanFile ||
      !applicationFile ||
      !consentFile
    ) {
      removeUploadedFiles();
      req.session.flash = { type: 'error', text: '모든 항목과 파일을 제출해 주세요.' };
      return res.redirect('/dashboard');
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      removeUploadedFiles();
      req.session.flash = { type: 'error', text: '대표자 이메일 형식이 올바르지 않습니다.' };
      return res.redirect('/dashboard');
    }

    const now = new Date().toISOString();
    const normalizedTeamName = teamName.trim();
    const normalizedBusinessName = businessName.trim();
    const normalizedRepresentativeName = representativeName.trim();
    const normalizedContactEmail = contactEmail.trim().toLowerCase();
    const fallbackSchoolName = req.session.user.schoolName || '-';

    db.prepare(
      `
      INSERT INTO submissions (
        user_id,
        team_name,
        business_name,
        school_name,
        representative_name,
        contact_email,
        document_summary,
        business_plan_file_path,
        business_plan_original_name,
        business_plan_mime_type,
        file_path,
        original_name,
        mime_type,
        consent_file_path,
        consent_original_name,
        consent_mime_type,
        created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    ).run(
      req.session.user.id,
      normalizedTeamName,
      normalizedBusinessName,
      fallbackSchoolName,
      normalizedRepresentativeName,
      normalizedContactEmail,
      '-',
      businessPlanFile.path,
      businessPlanFile.originalname,
      businessPlanFile.mimetype,
      applicationFile.path,
      applicationFile.originalname,
      applicationFile.mimetype,
      consentFile.path,
      consentFile.originalname,
      consentFile.mimetype,
      now
    );

    try {
      const mailResult = await sendSubmissionEmail({
        user: req.session.user,
        teamName: normalizedTeamName,
        businessName: normalizedBusinessName,
        representativeName: normalizedRepresentativeName,
        contactEmail: normalizedContactEmail,
        businessPlanFile,
        applicationFile,
        consentFile,
        submittedAt: now
      });

      if (mailResult.sent) {
        req.session.flash = {
          type: 'success',
          text: '1차 서류가 정상 제출되었고, 운영 이메일로 전송되었습니다.'
        };
      } else {
        req.session.flash = {
          type: 'success',
          text: '1차 서류가 정상 저장되었습니다.'
        };
      }
    } catch (mailError) {
      console.error('[MAIL] Submission email failed:', mailError);
      req.session.flash = {
        type: 'success',
        text: '1차 서류가 정상 저장되었습니다.'
      };
    }

    return res.redirect('/dashboard');
  });
});

app.get('/submissions/:id/download', requireAuth, (req, res) => {
  const submissionId = Number(req.params.id);

  const submission = db
    .prepare(
      `
      SELECT id, user_id, file_path, original_name
           , business_plan_file_path, business_plan_original_name
           , consent_file_path, consent_original_name
      FROM submissions
      WHERE id = ?
      LIMIT 1
    `
    )
    .get(submissionId);

  if (!submission) {
    return res.status(404).render('404');
  }

  const isAdmin = req.session.user.role === 'admin';
  if (!isAdmin && submission.user_id !== req.session.user.id) {
    return res.status(403).render('403');
  }

  const downloadType = req.query.type;
  let targetPath = submission.file_path;
  let targetName = submission.original_name;
  if (downloadType === 'business-plan') {
    targetPath = submission.business_plan_file_path;
    targetName = submission.business_plan_original_name;
  } else if (downloadType === 'consent') {
    targetPath = submission.consent_file_path;
    targetName = submission.consent_original_name;
  }

  if (!targetPath || !fs.existsSync(targetPath)) {
    req.session.flash = { type: 'error', text: '파일이 존재하지 않습니다.' };
    return res.redirect('/dashboard');
  }

  return res.download(targetPath, targetName);
});

app.get('/admin', requireAdmin, (_req, res) => {
  const submissions = db
    .prepare(
      `
      SELECT
             s.id,
             s.team_name,
             s.business_name,
             s.representative_name,
             s.contact_email,
             s.business_plan_original_name,
             s.original_name,
             s.consent_original_name,
             s.created_at,
             u.email, u.contact_name
      FROM submissions s
      JOIN users u ON u.id = s.user_id
      ORDER BY s.created_at DESC
    `
    )
    .all();

  const notices = db
    .prepare('SELECT id, title, content, created_at FROM notices ORDER BY created_at DESC')
    .all();

  return res.render('admin', { submissions, notices });
});

app.post('/admin/notices', requireAdmin, (req, res) => {
  const { title, content } = req.body;

  if (!title || !content) {
    req.session.flash = { type: 'error', text: '제목과 내용을 모두 입력해 주세요.' };
    return res.redirect('/admin');
  }

  db.prepare(
    'INSERT INTO notices (title, content, created_at, author_id) VALUES (?, ?, ?, ?)'
  ).run(title.trim(), content.trim(), new Date().toISOString(), req.session.user.id);

  req.session.flash = { type: 'success', text: '공지사항이 등록되었습니다.' };
  return res.redirect('/admin');
});

app.use((_req, res) => {
  res.status(404).render('404');
});

app.listen(PORT, () => {
  console.log(`SAGE KOREA 웹사이트가 실행되었습니다: http://localhost:${PORT}`);
});

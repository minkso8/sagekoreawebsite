# SAGE KOREA 웹사이트

청소년 창업대회 운영을 위한 SAGE KOREA 웹사이트입니다.

## 주요 기능
- SAGE 소개 페이지
- 공지사항 목록/상세
- 참가팀 회원가입/로그인
- 로그인 참가자 1차 서류 업로드
- 관리자 공지 등록 및 제출 서류 확인

## 실행 방법
1. 의존성 설치
```bash
npm install
```

2. 환경변수 설정
```bash
cp .env.example .env
```

3. 서버 실행
```bash
npm run start
```

브라우저에서 `http://localhost:3000`으로 접속합니다.

## 서버 배포 (Ubuntu)
- 배포 스크립트: `deploy/scripts/setup_ubuntu.sh`
- 문서: `deploy/README.md`

## 관리자 계정
- 기본 이메일: `admin@sagekorea.org`
- 기본 비밀번호: `ChangeMe123!`

실서비스에서는 반드시 `.env`에서 관리자 비밀번호와 `SESSION_SECRET`을 변경하세요.

## 파일 업로드
- 저장 위치: `uploads/`
- 허용 형식: PDF, DOC, DOCX, PPT, PPTX, HWP
- 최대 용량: 25MB

## 제출 메일 자동 전송
참가팀이 `/dashboard`에서 1차 서류를 제출하면, 첨부파일과 입력한 내용이 메일로 자동 전송됩니다.

`.env`에 SMTP 정보를 설정하세요.

```bash
SUBMISSION_NOTIFY_EMAIL=sagesouthkorea@naver.com
SMTP_HOST=smtp.naver.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=your_smtp_id
SMTP_PASS=your_smtp_password
MAIL_FROM=SAGE KOREA <your_smtp_id>
```

- `SUBMISSION_NOTIFY_EMAIL`: 수신자 이메일
- `SMTP_*`: 발신 SMTP 서버 정보
- `MAIL_FROM`: 메일 발신자 표시값 (선택)

설정이 없으면 서류는 DB/파일로는 저장되지만, 이메일은 전송되지 않습니다.

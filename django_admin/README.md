# Django Admin for SAGE Website

이 폴더는 기존 Node 앱의 SQLite(`../data/sage.db`)를 Django Admin으로 관리하기 위한 프로젝트입니다.

## 1) 가상환경 + 의존성 설치

```bash
cd django_admin
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

## 2) 마이그레이션

```bash
python manage.py makemigrations accounts
python manage.py migrate
```

- `accounts_user`, `django_session`, `django_admin_log` 등 Django용 테이블이 같은 DB(`data/sage.db`)에 추가됩니다.
- 기존 Node 테이블(`users`, `notices`, `submissions`)은 그대로 유지됩니다.

## 3) 관리자 계정 생성

```bash
python manage.py createsuperuser
```

## 4) 서버 실행

```bash
python manage.py runserver 8000
```

- 관리자: http://127.0.0.1:8000/admin/
- 회원가입: http://127.0.0.1:8000/signup/
- 로그인: http://127.0.0.1:8000/login/
- 내 정보: http://127.0.0.1:8000/me/

## 5) DB 확인 방법

```bash
sqlite3 ../data/sage.db '.tables'
sqlite3 ../data/sage.db 'SELECT id, email, username, full_name, school_name FROM users ORDER BY id DESC LIMIT 10;'
```

Django Admin 안에서는 다음 메뉴로 기존 사이트 데이터를 관리할 수 있습니다.
- `Site Users (Node)`
- `Notice`
- `Submission`

또한 Django 자체 인증 계정(`Users`)도 별도로 관리됩니다.

# Bulk Email Sender

Send emails **separately** to each user in a list using Node.js and Nodemailer.

## Setup

```bash
cd bulk-email-sender
npm install
cp .env.example .env
```

Edit `.env` with your SMTP credentials (Gmail, Outlook, SendGrid SMTP, etc.).

## Provide Your Files

Place or update these three files:

| File | Purpose |
|------|---------|
| `data/users.txt` | List of recipients (one per line) |
| `data/subject.txt` | Email subject |
| `data/content.html` | Email body (HTML or plain text) |

### User list formats

**Text file** (`users.txt`):

```text
user1@example.com
user2@example.com
John Doe <john@example.com>
```

**JSON file** (`users.json`):

```json
[
  { "name": "John", "email": "john@example.com" },
  { "email": "jane@example.com" }
]
```

### Personalization

Use placeholders in subject and content:

- `{{name}}` — recipient name (falls back to "there")
- `{{email}}` — recipient email

## Run

Preview without sending:

```bash
npm run dry-run
```

Send emails:

```bash
npm start
```

Use custom file paths:

```bash
npm start -- --users my-users.txt --subject my-subject.txt --content my-content.html
```

## Gmail Setup

1. Enable 2-Step Verification on your Google account.
2. Create an [App Password](https://myaccount.google.com/apppasswords).
3. Set in `.env`:

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your@gmail.com
SMTP_PASS=your-16-char-app-password
FROM_EMAIL=your@gmail.com
```

## Options

| Flag | Description |
|------|-------------|
| `--users <file>` | Path to user list |
| `--subject <file>` | Path to subject file |
| `--content <file>` | Path to content file |
| `--delay <ms>` | Delay between emails (default: 1000ms) |
| `--dry-run` | Preview only, no sending |

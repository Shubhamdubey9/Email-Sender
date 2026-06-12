import fs from "fs/promises";
import path from "path";

/**
 * Parse a user line: "email@example.com" or "Name <email@example.com>"
 */
export function parseUserLine(line) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) {
    return null;
  }

  const match = trimmed.match(/^(.+?)\s*<([^>]+)>$/);
  if (match) {
    return { name: match[1].trim(), email: match[2].trim() };
  }

  return { name: null, email: trimmed };
}

/**
 * Read users from a text file (one per line) or JSON array file.
 */
export async function readUsers(filePath) {
  const content = await fs.readFile(filePath, "utf-8");
  const ext = path.extname(filePath).toLowerCase();

  if (ext === ".json") {
    const data = JSON.parse(content);
    const list = Array.isArray(data) ? data : data.users;
    if (!Array.isArray(list)) {
      throw new Error("JSON file must be an array or { users: [...] }");
    }
    return list.map((entry) => {
      if (typeof entry === "string") {
        return parseUserLine(entry);
      }
      return {
        name: entry.name ?? null,
        email: String(entry.email).trim(),
      };
    }).filter(Boolean);
  }

  return content
    .split("\n")
    .map(parseUserLine)
    .filter(Boolean);
}

export async function readTextFile(filePath) {
  const content = await fs.readFile(filePath, "utf-8");
  return content.trim();
}

export function applyTemplate(template, user) {
  const name = user.name || "there";
  return template
    .replaceAll("{{name}}", name)
    .replaceAll("{{email}}", user.email);
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function parseArgs(argv) {
  const args = {
    users: "data/users.txt",
    subject: "data/subject.txt",
    content: "data/content.html",
    dryRun: false,
    delay: null,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--dry-run") {
      args.dryRun = true;
    } else if (arg === "--users" && argv[i + 1]) {
      args.users = argv[++i];
    } else if (arg === "--subject" && argv[i + 1]) {
      args.subject = argv[++i];
    } else if (arg === "--content" && argv[i + 1]) {
      args.content = argv[++i];
    } else if (arg === "--delay" && argv[i + 1]) {
      args.delay = Number(argv[++i]);
    } else if (arg === "--help" || arg === "-h") {
      args.help = true;
    }
  }

  return args;
}

export function printHelp() {
  console.log(`
Bulk Email Sender

Usage:
  npm start
  npm start -- --users data/users.txt --subject data/subject.txt --content data/content.html
  npm run dry-run

Options:
  --users <file>     User list (.txt or .json)     [default: data/users.txt]
  --subject <file>   Subject text file             [default: data/subject.txt]
  --content <file>   Email body (.html or .txt)    [default: data/content.html]
  --delay <ms>       Delay between sends           [default: DELAY_MS from .env or 1000]
  --dry-run          Preview without sending
  --help, -h         Show this help
`);
}

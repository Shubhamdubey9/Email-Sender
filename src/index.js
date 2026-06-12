import "dotenv/config";
import fs from "fs/promises";
import nodemailer from "nodemailer";
import path from "path";
import { fileURLToPath } from "url";
import {
  readUsers,
  readTextFile,
  applyTemplate,
  sleep,
  parseArgs,
  printHelp,
} from "./utils.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");

function resolvePath(filePath) {
  return path.isAbsolute(filePath) ? filePath : path.join(projectRoot, filePath);
}

function validateEnv() {
  const required = ["SMTP_HOST", "SMTP_USER", "SMTP_PASS", "FROM_EMAIL"];
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length) {
    throw new Error(
      `Missing environment variables: ${missing.join(", ")}\nCopy .env.example to .env and fill in your SMTP settings.`
    );
  }
}

function createTransporter() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

async function sendBulkEmails() {
  const args = parseArgs(process.argv.slice(2));

  if (args.help) {
    printHelp();
    return;
  }

  const usersPath = resolvePath(args.users);
  const subjectPath = resolvePath(args.subject);
  const contentPath = resolvePath(args.content);
  const delayMs = args.delay ?? Number(process.env.DELAY_MS || 1000);
  const attachmentPath = process.env.ATTACHMENT_PATH
    ? resolvePath(process.env.ATTACHMENT_PATH)
    : null;

  console.log("Loading files...");
  console.log(`  Users:   ${usersPath}`);
  console.log(`  Subject: ${subjectPath}`);
  console.log(`  Content: ${contentPath}`);

  let attachments = [];
  if (attachmentPath) {
    try {
      await fs.access(attachmentPath);
      attachments = [{ path: attachmentPath }];
      console.log(`  Resume:  ${attachmentPath}`);
    } catch {
      if (args.dryRun) {
        console.log(`  Resume:  (not found — add file before sending: ${attachmentPath})`);
      } else {
        throw new Error(`Attachment not found: ${attachmentPath}`);
      }
    }
  }

  const users = await readUsers(usersPath);
  const subjectTemplate = await readTextFile(subjectPath);
  const contentTemplate = await readTextFile(contentPath);

  if (users.length === 0) {
    throw new Error("No users found in the user list file.");
  }

  console.log(`\nFound ${users.length} recipient(s).\n`);

  if (args.dryRun) {
    console.log("DRY RUN — no emails will be sent.\n");
    for (const user of users) {
      const subject = applyTemplate(subjectTemplate, user);
      console.log(`To: ${user.name ? `${user.name} <${user.email}>` : user.email}`);
      console.log(`Subject: ${subject}`);
      console.log("---");
    }
    return;
  }

  validateEnv();
  const transporter = createTransporter();
  await transporter.verify();
  console.log("SMTP connection verified.\n");

  const fromName = process.env.FROM_NAME || "";
  const fromEmail = process.env.FROM_EMAIL;
  const from = fromName ? `"${fromName}" <${fromEmail}>` : fromEmail;

  const results = { sent: 0, failed: 0, errors: [] };

  for (let i = 0; i < users.length; i++) {
    const user = users[i];
    const to = user.name ? `"${user.name}" <${user.email}>` : user.email;
    const subject = applyTemplate(subjectTemplate, user);
    const html = applyTemplate(contentTemplate, user);
    const isHtml = contentPath.endsWith(".html");

    try {
      await transporter.sendMail({
        from,
        to,
        subject,
        ...(isHtml ? { html } : { text: html }),
        ...(attachments.length ? { attachments } : {}),
      });

      results.sent++;
      console.log(`[${i + 1}/${users.length}] Sent to ${user.email}`);
    } catch (error) {
      results.failed++;
      results.errors.push({ email: user.email, error: error.message });
      console.error(`[${i + 1}/${users.length}] Failed for ${user.email}: ${error.message}`);
    }

    if (i < users.length - 1 && delayMs > 0) {
      await sleep(delayMs);
    }
  }

  console.log("\n--- Summary ---");
  console.log(`Sent:   ${results.sent}`);
  console.log(`Failed: ${results.failed}`);

  if (results.errors.length) {
    console.log("\nErrors:");
    for (const { email, error } of results.errors) {
      console.log(`  ${email}: ${error}`);
    }
    process.exitCode = 1;
  }
}

sendBulkEmails().catch((error) => {
  console.error(`\nError: ${error.message}`);
  process.exit(1);
});

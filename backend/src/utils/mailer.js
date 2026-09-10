// src/utils/mailer.js
const nodemailer = require("nodemailer");
const env = require("../config/env");

let transporter = null;
let smtpConfigured = false;

if (env.smtp.host && env.smtp.user && env.smtp.pass) {
  transporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.port === 465,
    auth: { user: env.smtp.user, pass: env.smtp.pass },
  });
  smtpConfigured = true;
}

/**
 * Kirim email. Kalau SMTP belum dikonfigurasi di .env, fallback ke
 * console.log supaya fitur (mis. reset password) tetap bisa dites di lokal
 * tanpa perlu setup email server beneran — link/kode-nya kelihatan di
 * terminal backend.
 */
async function sendMail({ to, subject, html, text }) {
  if (!smtpConfigured) {
    console.log(
      "\n=== [mailer] SMTP belum dikonfigurasi, email di-log di sini saja ===",
    );
    console.log(`To: ${to}`);
    console.log(`Subject: ${subject}`);
    console.log(text || html);
    console.log("=== [mailer] akhir email ===\n");
    return { simulated: true };
  }

  return transporter.sendMail({
    from: env.smtp.from || "AGSATU Task Manager <no-reply@agsatu.net>",
    to,
    subject,
    html,
    text,
  });
}

module.exports = { sendMail, isSmtpConfigured: () => smtpConfigured };

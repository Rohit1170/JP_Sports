/* Sends email through any SMTP service (Brevo, Amazon SES, Zoho, Gmail, Mailgun…), set in .env.
   With no SMTP settings on your own computer, emails are printed in the server's terminal instead,
   so sign-in can be tested without an email account. In production, SMTP is required. */
"use strict";
const nodemailer = require("nodemailer");
const { config } = require("./config");

const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
const FROM = process.env.MAIL_FROM || `${config.SITE_NAME} <no-reply@localhost>`;
// a username without its password counts as "not set up yet", so sign-in keeps working (codes in the terminal)
const transport = SMTP_HOST && (!SMTP_USER || SMTP_PASS)
  ? nodemailer.createTransport({ host: SMTP_HOST, port: +SMTP_PORT || 587, secure: +SMTP_PORT === 465, auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined })
  : null;
const enabled = !!transport;

async function send({ to, subject, text, html }) {
  if (transport) return transport.sendMail({ from: FROM, to, subject, text, html });
  if (config.PRODUCTION) throw new Error("Email is not set up (SMTP_HOST is missing)");
  console.log(`\n──── Email (not sent: SMTP is not set up) ────\nTo: ${to}\nSubject: ${subject}\n\n${text}\n──────────────────────────────────────────────\n`);
}

function sendLoginCode(to, code, minutes) {
  const subject = `${code} is your ${config.SITE_NAME} sign-in code`;
  const text = `Your ${config.SITE_NAME} sign-in code is ${code}\n\nIt works once and expires in ${minutes} minutes.\nIf you didn't ask for it, you can ignore this email; nobody can sign in without the code.`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:460px;margin:0 auto;padding:28px;color:#111">
    <p style="font-size:13px;letter-spacing:2px;text-transform:uppercase;color:#ef7f2b;margin:0 0 6px;font-weight:700">${config.SITE_NAME}</p>
    <h1 style="font-size:22px;margin:0 0 18px">Your sign-in code</h1>
    <p style="font-size:34px;font-weight:700;letter-spacing:10px;background:#f2f5f9;border-radius:12px;padding:16px 0;text-align:center;margin:0 0 18px;color:#175893">${code}</p>
    <p style="font-size:14px;line-height:1.5;color:#555;margin:0">It works once and expires in ${minutes} minutes. If you didn't ask for it, you can ignore this email; nobody can sign in without the code.</p></div>`;
  return send({ to, subject, text, html });
}

module.exports = { send, sendLoginCode, enabled };

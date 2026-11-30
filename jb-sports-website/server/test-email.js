/* Checks the email settings in .env by sending one test sign-in email.
   Usage:  npm run test-email -- you@example.com */
"use strict";
const mailer = require("./mailer");
const to = process.argv[2];
if (!to) { console.log("Usage: npm run test-email -- you@example.com"); process.exit(1); }
if (!mailer.enabled) {
  console.log(process.env.SMTP_HOST ? "SMTP_PASS is empty in .env. Paste the app password after SMTP_PASS= and save." : "SMTP_HOST is empty in .env, so emails are only printed in the terminal. Fill in the SMTP settings first.");
  process.exit(1);
}
mailer.sendLoginCode(to, "123456", 10)
  .then((info) => console.log(`Sent to ${to}. The mail server replied: ${info.response}`))
  .catch((err) => { console.error(`Couldn't send: ${err.message}`); process.exit(1); });

const express = require('express');
const rateLimit = require('express-rate-limit');
const nodemailer = require('nodemailer');
const Feedback = require('../models/Feedback');
const { cleanText, escapeHtml } = require('../utils/text');

const router = express.Router();
const feedbackLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many feedback submissions. Please try again later.' }
});

/* ══════════════════════════════════════
   EMAIL SENDING
   Render's FREE plan blocks outbound SMTP (ports 25/465/587), so Gmail SMTP
   cannot work there. The primary path is therefore an HTTPS email API
   (Resend, port 443 — allowed on every plan). Gmail SMTP is kept only as a
   fallback for paid Render plans / local use.
══════════════════════════════════════ */
function buildEmail(feedback) {
  const name = escapeHtml(feedback.name);
  const cafe = escapeHtml(feedback.cafe);
  const type = escapeHtml(feedback.type);
  const message = escapeHtml(feedback.message).replace(/\n/g, '<br>');
  return {
    subject: `[VITB Cafes] ${feedback.type} - ${feedback.cafe}`.replace(/[\r\n]+/g, ' '),
    html: `<div style="font-family:Arial,sans-serif;max-width:560px"><h2>New VITB Cafes feedback</h2><p><b>From:</b> ${name}</p><p><b>Cafe:</b> ${cafe}</p><p><b>Type:</b> ${type}</p><p><b>Message:</b><br>${message}</p></div>`
  };
}

async function sendViaResend({ subject, html }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from: 'VITB Cafes <onboarding@resend.dev>',
      to: [process.env.FEEDBACK_TO],
      subject,
      html
    }),
    signal: AbortSignal.timeout(10000)
  });
  if (!res.ok) throw new Error(`Resend API ${res.status}: ${await res.text()}`);
}

let transporter;
function getTransporter() {
  if (!process.env.GMAIL_USER || !process.env.GMAIL_PASS) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 587,
      secure: false,
      auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_PASS },
      // Fail fast instead of hanging for ~2 minutes when the port is blocked.
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000
    });
  }
  return transporter;
}

async function sendFeedbackEmail(feedback) {
  if (!process.env.FEEDBACK_TO) {
    console.warn('Feedback email skipped: FEEDBACK_TO is not set.');
    return false;
  }
  const mail = buildEmail(feedback);

  if (process.env.RESEND_API_KEY) {
    await sendViaResend(mail);
    return true;
  }

  const mailer = getTransporter();
  if (mailer) {
    await mailer.sendMail({
      from: `"VITB Cafes" <${process.env.GMAIL_USER}>`,
      to: process.env.FEEDBACK_TO,
      ...mail
    });
    return true;
  }

  console.warn('Feedback email skipped: set RESEND_API_KEY (recommended) or GMAIL_USER + GMAIL_PASS.');
  return false;
}

// POST /api/feedback
router.post('/', feedbackLimiter, async (req, res, next) => {
  try {


    const clientId = cleanText(req.body.clientId, 100);
const ip = cleanText(req.ip, 100);
const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);

if (clientId && ip) {
  const recentCount = await Feedback.countDocuments({
    clientId,
    ip,
    createdAt: { $gte: cutoff }
  });

  if (recentCount >= 2) {
    return res.status(429).json({
      error: 'Sorry, you can only send two feedbacks within 24 hours.'
    });
  }
}
    
    const message = cleanText(req.body.message, 800);
    if (!message) return res.status(400).json({ error: 'message is required.' });

    const feedback = await Feedback.create({
      name: cleanText(req.body.name, 60, 'Anonymous VITian'),
      cafe: cleanText(req.body.cafe, 60, 'General'),
      type: cleanText(req.body.type, 80, 'General Feedback'),
      message,
      clientId,
      ip
    });

    // Respond right away; the email is sent in the background so a slow or
    // failing mail service can never make the user wait.
    res.status(201).json({ success: true });

    sendFeedbackEmail(feedback)
      .then((sent) => { if (sent) console.log('Feedback email sent.'); })
      .catch((emailError) => console.error('Feedback email was not sent:', emailError.message));
  } catch (error) {
    next(error);
  }
});

module.exports = router;

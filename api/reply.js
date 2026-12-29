import nodemailer from 'nodemailer';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizeHeaderLine(value) {
  return String(value ?? '').replace(/[\r\n]+/g, ' ').trim();
}

function getFirebaseAdminAuth(projectId) {
  if (!getApps().length) {
    initializeApp({ projectId });
  }
  return getAuth();
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  const gmailUser = (process.env.GMAIL_USER || '').trim();
  const gmailAppPassword = (process.env.GMAIL_APP_PASSWORD || '').trim();
  const firebaseProjectId = (process.env.FIREBASE_PROJECT_ID || '').trim();

  if (!gmailUser || !gmailAppPassword || !firebaseProjectId) {
    return res.status(500).json({
      error:
        'Server email configuration is missing. Please set GMAIL_USER, GMAIL_APP_PASSWORD, and FIREBASE_PROJECT_ID in Vercel.',
    });
  }

  // Extract Firebase ID token from Authorization: Bearer <token>
  const authHeader = req.headers?.authorization || req.headers?.Authorization || '';
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid authorization token.' });
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    return res.status(401).json({ error: 'Missing authorization token.' });
  }

  // Verify token and ensure verified email matches GMAIL_USER
  let decodedToken;
  try {
    const adminAuth = getFirebaseAdminAuth(firebaseProjectId);
    decodedToken = await adminAuth.verifyIdToken(idToken);
  } catch {
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }

  const callerEmail = (decodedToken.email || '').trim().toLowerCase();
  if (decodedToken.email_verified !== true || callerEmail !== gmailUser.toLowerCase()) {
    return res.status(403).json({
      error: 'Forbidden: verified account email does not match authorized sender.',
    });
  }

  // Safely parse JSON body
  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: 'Invalid JSON request body.' });
    }
  }

  if (!body || typeof body !== 'object') {
    return res.status(400).json({ error: 'Request body must be a JSON object.' });
  }

  const to = sanitizeHeaderLine(body.to);
  const subject = sanitizeHeaderLine(body.subject);
  const message = typeof body.message === 'string' ? body.message.trim() : '';

  if (!to || to.length > 150 || !EMAIL_REGEX.test(to)) {
    return res.status(400).json({ error: 'Please provide a valid recipient email address.' });
  }

  if (!subject || subject.length > 200) {
    return res.status(400).json({ error: 'Subject is required (max 200 characters).' });
  }

  if (!message || message.length > 5000) {
    return res.status(400).json({ error: 'Message body is required (max 5000 characters).' });
  }

  try {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: gmailUser,
        pass: gmailAppPassword,
      },
    });

    await transporter.sendMail({
      from: `"PPW DevStudio" <${gmailUser}>`,
      to,
      replyTo: gmailUser,
      subject,
      text: message,
    });

    return res.status(200).json({ success: true });
  } catch (err) {
    console.error('Failed to send reply email:', err instanceof Error ? err.message : 'Unknown error');
    return res.status(502).json({
      error: 'Failed to send email via Gmail. Please check your Gmail App Password and try again.',
    });
  }
}

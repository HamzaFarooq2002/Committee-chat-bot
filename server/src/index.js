import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { config } from './config.js';
import {
  createSession,
  getSession,
  progressFromState,
  processUserMessage,
  resetSession,
} from './sessionStore.js';
import { createAssistantReply } from './services/gemini.js';

const app = express();
const globalLimiter = rateLimit({
  windowMs: config.rateLimitWindowMs,
  max: config.apiGlobalMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again shortly.' },
});
const messageLimiter = rateLimit({
  windowMs: config.rateLimitWindowMs,
  max: config.apiMessagesMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Message limit reached. Please wait and retry.' },
});

app.disable('x-powered-by');
app.use(helmet());
app.use(globalLimiter);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || origin === config.clientOrigin) {
        callback(null, true);
        return;
      }

      callback(new Error('Origin not allowed by CORS.'));
    },
  }),
);
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/session', (_req, res) => {
  const session = createSession();
  res.json(formatSessionPayload(session));
});

app.post('/api/session/:sessionId/reset', (req, res) => {
  const session = resetSession(req.params.sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found.' });
  }

  return res.json(formatSessionPayload(session));
});

app.post('/api/message', messageLimiter, async (req, res) => {
  const { sessionId, text } = req.body || {};
  if (!isValidSessionId(sessionId)) {
    return res.status(400).json({ error: 'Valid sessionId is required.' });
  }

  const trimmedText = String(text || '').trim();
  if (!trimmedText) {
    return res.status(400).json({ error: 'Message text is required.' });
  }

  if (trimmedText.length > config.maxMessageChars) {
    return res.status(400).json({
      error: `Message is too long. Max ${config.maxMessageChars} characters.`,
    });
  }

  const session = getSession(sessionId);

  if (!session) {
    return res.status(404).json({ error: 'Session not found.' });
  }

  const result = processUserMessage(session, trimmedText);

  const assistantText = await createAssistantReply({
    language: session.language,
    fallbackReply: result.reply,
    state: session.state,
    stepTitle: progressFromState(session.state, session.language).label,
    userText: trimmedText,
    context: session.plan,
  });

  return res.json({
    sessionId: session.id,
    message: assistantText,
    summary: result.summary,
    progress: progressFromState(session.state, session.language),
  });
});

app.use((error, _req, res, _next) => {
  if (error?.message === 'Origin not allowed by CORS.') {
    return res.status(403).json({ error: 'Origin not allowed.' });
  }

  return res.status(500).json({ error: 'Unexpected server error.' });
});

app.listen(config.port, () => {
  console.log(`Committee server listening on http://localhost:${config.port}`);
});

function formatSessionPayload(session) {
  return {
    sessionId: session.id,
    message: session.messages[0].text,
    progress: progressFromState(session.state, session.language),
    summary: null,
    language: session.language,
  };
}

function isValidSessionId(sessionId) {
  return typeof sessionId === 'string' && sessionId.length >= 20 && sessionId.length <= 64;
}

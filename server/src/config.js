import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const envPathFromConfig = path.resolve(__dirname, '../../.env');
const envPathFromCwd = path.resolve(process.cwd(), '../.env');
const envPath = fs.existsSync(envPathFromConfig) ? envPathFromConfig : envPathFromCwd;

dotenv.config({ path: envPath });

function env(name, fallback = '') {
  const value = process.env[name];
  if (typeof value !== 'string') {
    return fallback;
  }
  return value.trim();
}

export const config = {
  port: Number(env('PORT', '4000')),
  clientOrigin: env('CLIENT_ORIGIN', 'http://localhost:5173'),
  geminiApiKey: env('GEMINI_API_KEY'),
  geminiModel: env('GEMINI_MODEL', 'gemini-1.5-flash'),
  apiGlobalMax: Number(env('API_GLOBAL_MAX', '120')),
  apiMessagesMax: Number(env('API_MESSAGES_MAX', '40')),
  rateLimitWindowMs: Number(env('RATE_LIMIT_WINDOW_MS', String(15 * 60 * 1000))),
  maxMessageChars: Number(env('MAX_MESSAGE_CHARS', '400')),
};

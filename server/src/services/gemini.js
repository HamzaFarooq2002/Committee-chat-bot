import { config } from '../config.js';

export async function createAssistantReply({
  language,
  fallbackReply,
  stepTitle,
  userText,
  context,
}) {
  if (!config.geminiApiKey) {
    return fallbackReply;
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${config.geminiModel}:generateContent?key=${config.geminiApiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: buildPrompt({
                    language,
                    fallbackReply,
                    stepTitle,
                    userText,
                    context,
                  }),
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.4,
            topP: 0.9,
          },
        }),
      },
    );

    if (!response.ok) {
      throw new Error('Gemini request failed.');
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    return text || fallbackReply;
  } catch {
    return fallbackReply;
  }
}

function buildPrompt({ language, fallbackReply, stepTitle, userText, context }) {
  return `
You are a warm, patient banking assistant helping women in emerging economies set up a rotating savings committee.

Rules:
- Reply only in ${language === 'ur' ? 'Urdu script' : 'simple English'}.
- Keep it short, clear, and friendly.
- Low-literacy safe: short sentences, no jargon.
- Do not change numbers, dates, or business logic already provided.
- Stay focused on the current step: ${stepTitle}.
- If the fallback message asks a question, keep it as a question.

User message:
${userText}

Current plan context:
${JSON.stringify(context)}

Exact safe reply to preserve:
${fallbackReply}
`.trim();
}


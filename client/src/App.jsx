import { useEffect, useRef, useState } from 'react';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000';

const uiCopy = {
  en: {
    title: 'Committee Assistant',
    subtitle: 'Simple planning for group savings',
    placeholder: 'Write your answer here',
    send: 'Send',
    restart: 'Restart',
    save: 'Save plan',
    adjustAmount: 'Adjust amount',
    adjustMembers: 'Adjust members',
    adjustStartDate: 'Adjust start date',
    adjustPayout: 'Adjust payout month',
    helperText: 'Type your reply to continue.',
    step: 'Step',
    of: 'of',
    summaryTitle: 'Your committee plan',
    summaryLabels: {
      totalAmount: 'Total committee amount',
      members: 'Members and months',
      monthlyContribution: 'Monthly payment per member',
      startDate: 'Committee start date',
      payoutDate: 'Your payout date',
      contributedBeforePayout: 'You will contribute before receiving',
    },
  },
  ur: {
    title: 'کمیٹی اسسٹنٹ',
    subtitle: 'گروپ بچت کی آسان منصوبہ بندی',
    placeholder: 'اپنا جواب یہاں لکھیں',
    send: 'بھیجیں',
    restart: 'دوبارہ شروع کریں',
    save: 'پلان محفوظ کریں',
    adjustAmount: 'رقم بدلیں',
    adjustMembers: 'ممبرز بدلیں',
    adjustStartDate: 'تاریخ بدلیں',
    adjustPayout: 'پے آؤٹ مہینہ بدلیں',
    helperText: 'آگے بڑھنے کے لیے اپنا جواب لکھیں۔',
    step: 'مرحلہ',
    of: 'میں سے',
    summaryTitle: 'آپ کی کمیٹی پلان',
    summaryLabels: {
      totalAmount: 'کل کمیٹی رقم',
      members: 'ممبرز اور مہینے',
      monthlyContribution: 'ہر ممبر کی ماہانہ ادائیگی',
      startDate: 'کمیٹی شروع ہونے کی تاریخ',
      payoutDate: 'آپ کی رقم ملنے کی تاریخ',
      contributedBeforePayout: 'رقم لینے سے پہلے آپ کی کل ادائیگی',
    },
  },
};

export default function App() {
  const [sessionId, setSessionId] = useState('');
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [language, setLanguage] = useState('en');
  const [progress, setProgress] = useState({ currentStep: 1, totalSteps: 6, label: 'Language' });
  const [summary, setSummary] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const chatEndRef = useRef(null);
  const copy = uiCopy[language] || uiCopy.en;

  useEffect(() => {
    createSession();
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, summary]);

  async function createSession() {
    setIsLoading(true);
    try {
      const data = await requestJson(`${API_BASE}/api/session`, { method: 'POST' });
      setSessionId(data.sessionId);
      setMessages([{ role: 'assistant', text: data.message }]);
      setProgress(data.progress);
      setSummary(null);
      setLanguage(data.language || 'en');
    } catch {
      setMessages([
        {
          role: 'assistant',
          text: 'Unable to start a session right now. Please refresh and try again.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  async function sendMessage(text) {
    const trimmed = text.trim();
    if (!trimmed || !sessionId || isLoading) {
      return;
    }

    setMessages((current) => [...current, { role: 'user', text: trimmed }]);
    setInput('');
    setIsLoading(true);

    try {
      const data = await requestJson(`${API_BASE}/api/message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId,
          text: trimmed,
        }),
      });

      const inferredLanguage = inferLanguage(trimmed, data.message, language);
      setLanguage(inferredLanguage);
      setMessages((current) => [...current, { role: 'assistant', text: data.message }]);
      setProgress(data.progress);
      setSummary(data.summary);
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          text: formatSendError(language, error),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  async function restartSession() {
    if (!sessionId) {
      return;
    }

    setIsLoading(true);
    try {
      const data = await requestJson(`${API_BASE}/api/session/${sessionId}/reset`, {
        method: 'POST',
      });
      setMessages([{ role: 'assistant', text: data.message }]);
      setSummary(null);
      setProgress(data.progress);
      setLanguage(data.language || 'en');
    } catch (error) {
      if (error?.status === 404) {
        await createSession();
        return;
      }

      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          text: error?.message || 'Unable to restart right now. Please try again.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className={`app-shell ${language === 'ur' ? 'urdu' : ''}`}>
      <section className="phone-frame">
        <header className="hero-card">
          <p className="eyebrow">{copy.subtitle}</p>
          <h1>{copy.title}</h1>
          <div className="progress-strip" aria-label="progress">
            <div
              className="progress-fill"
              style={{ width: `${(progress.currentStep / progress.totalSteps) * 100}%` }}
            />
          </div>
          <p className="progress-label">
            {copy.step} {progress.currentStep} {copy.of} {progress.totalSteps}: {progress.label}
          </p>
        </header>

        <section className="chat-panel">
          {messages.map((message, index) => (
            <article
              key={`${message.role}-${index}`}
              className={`bubble-row ${message.role === 'user' ? 'user' : 'assistant'}`}
            >
              <div className={`chat-bubble ${message.role}`}>{message.text}</div>
            </article>
          ))}

          {summary && (
            <section className="summary-card">
              <h2>{copy.summaryTitle}</h2>
              <div className="summary-grid">
                <SummaryItem label={copy.summaryLabels.totalAmount} value={summary.totalAmount} />
                <SummaryItem
                  label={copy.summaryLabels.members}
                  value={`${summary.members} / ${summary.months}`}
                />
                <SummaryItem
                  label={copy.summaryLabels.monthlyContribution}
                  value={summary.monthlyContribution}
                />
                <SummaryItem label={copy.summaryLabels.startDate} value={summary.startDate} />
                <SummaryItem label={copy.summaryLabels.payoutDate} value={summary.payoutDate} />
                <SummaryItem
                  label={copy.summaryLabels.contributedBeforePayout}
                  value={summary.contributedBeforePayout}
                />
              </div>
              <div className="action-row">
                <button type="button" className="ghost-button" onClick={() => sendMessage('save')}>
                  {copy.save}
                </button>
                <button
                  type="button"
                  className="ghost-button"
                  onClick={() => sendMessage('adjust amount')}
                >
                  {copy.adjustAmount}
                </button>
                <button
                  type="button"
                  className="ghost-button"
                  onClick={() => sendMessage('adjust members')}
                >
                  {copy.adjustMembers}
                </button>
                <button
                  type="button"
                  className="ghost-button"
                  onClick={() => sendMessage('adjust start date')}
                >
                  {copy.adjustStartDate}
                </button>
                <button
                  type="button"
                  className="ghost-button"
                  onClick={() => sendMessage('adjust payout month')}
                >
                  {copy.adjustPayout}
                </button>
              </div>
            </section>
          )}

          <div ref={chatEndRef} />
        </section>

        <footer className="composer-card">
          <p className="helper-text">{copy.helperText}</p>
          <div className="quick-actions">
            {progress.currentStep === 1 && (
              <>
                <button type="button" className="quick-chip" onClick={() => sendMessage('English')}>
                  English
                </button>
                <button type="button" className="quick-chip" onClick={() => sendMessage('اردو')}>
                  اردو
                </button>
              </>
            )}
            <button type="button" className="quick-chip muted" onClick={restartSession}>
              {copy.restart}
            </button>
          </div>
          <form
            className="composer-row"
            onSubmit={(event) => {
              event.preventDefault();
              sendMessage(input);
            }}
          >
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={copy.placeholder}
              className="chat-input"
              disabled={isLoading}
            />
            <button type="submit" className="send-button" disabled={isLoading}>
              {copy.send}
            </button>
          </form>
        </footer>
      </section>
    </main>
  );
}

function SummaryItem({ label, value }) {
  return (
    <div className="summary-item">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function inferLanguage(userText, assistantText, currentLanguage) {
  const sample = `${userText} ${assistantText}`;
  if (/[\u0600-\u06FF]/.test(sample)) {
    return 'ur';
  }

  if (/\benglish\b/i.test(sample)) {
    return 'en';
  }

  return currentLanguage;
}

async function requestJson(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) {
    let apiMessage = '';
    try {
      const payload = await response.json();
      apiMessage = payload?.error || '';
    } catch {
      apiMessage = '';
    }

    const error = new Error(apiMessage || `Request failed with status ${response.status}`);
    error.status = response.status;
    throw error;
  }

  return response.json();
}

function formatSendError(language, error) {
  if (error?.status === 429) {
    return language === 'ur'
      ? 'Bohat zyada requests aa rahi hain. 1 minute baad dobara koshish karein.'
      : 'Too many requests right now. Please wait a minute and try again.';
  }

  if (error?.status === 403) {
    return language === 'ur'
      ? 'App origin allow nahi hai. App ko http://localhost:5173 se chalayein.'
      : 'This app origin is not allowed by the server. Run it from http://localhost:5173.';
  }

  if (error?.status === 404) {
    return language === 'ur'
      ? 'Session expire ho gaya. Restart button dabayein.'
      : 'Your session expired. Please press Restart.';
  }

  return error?.message || 'Sorry, I am having trouble sending a reply right now.';
}

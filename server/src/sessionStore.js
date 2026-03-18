import crypto from 'node:crypto';
import {
  addMonths,
  formatCurrency,
  formatDateForLanguage,
  parsePositiveNumber,
  parseStartDate,
} from './utils.js';

const sessions = new Map();

const steps = [
  { state: 'language', labels: { en: 'Language', ur: 'زبان' } },
  { state: 'totalAmount', labels: { en: 'Amount needed', ur: 'درکار رقم' } },
  { state: 'members', labels: { en: 'Committee members', ur: 'کمیٹی ممبرز' } },
  { state: 'startDate', labels: { en: 'Start date', ur: 'شروع ہونے کی تاریخ' } },
  { state: 'payoutPosition', labels: { en: 'Payout month', ur: 'رقم ملنے کا مہینہ' } },
  { state: 'summary', labels: { en: 'Summary', ur: 'خلاصہ' } },
];

const copy = {
  en: {
    welcome:
      'Assalam-o-Alaikum. I can help you set up a simple committee plan. Please choose your language: English or Urdu.',
    askAmount: 'How much total money do you need for your committee?',
    invalidAmount: 'Please enter a reasonable amount in rupees, like 50000.',
    askMembers: 'How many women will be in your committee? This will also be the number of months.',
    invalidMembers: 'Please enter a whole number between 2 and 50.',
    askStartDate:
      'When would you like the committee to start? You can write March 19, 19-03-2026, or today.',
    invalidDate:
      'Please share a valid future or current date, like March 19, 19-03-2026, or today.',
    askPayoutPosition: 'Which month would you like to receive the full pot? Please choose a month number in the committee.',
    invalidPayout: 'Please enter a payout month between 1 and the total number of members.',
    summaryIntro: 'Here is your committee plan summary.',
    confirm: 'Would you like to save this plan, restart, or adjust a step?',
    saved: 'Your plan is saved for this session. You can also say restart if you want to make a new one.',
    restart: 'We have started again. Please choose your language: English or Urdu.',
    adjustPrompt: 'You can say adjust amount, adjust members, adjust start date, or adjust payout month.',
    monthlyContribution: 'Each member will pay',
    payoutDate: 'Your payout date will be',
  },
  ur: {
    welcome:
      'السلام علیکم۔ میں آپ کی کمیٹی پلان بنانے میں مدد کر سکتی ہوں۔ براہ کرم زبان منتخب کریں: English یا اردو۔',
    askAmount: 'آپ کو کل کتنی رقم چاہیے؟',
    invalidAmount: 'براہ کرم مناسب رقم درج کریں، جیسے 50000 روپے۔',
    askMembers: 'آپ کی کمیٹی میں کتنی خواتین ہوں گی؟ یہی مہینوں کی تعداد بھی ہوگی۔',
    invalidMembers: 'براہ کرم 2 سے 50 کے درمیان مکمل عدد درج کریں۔',
    askStartDate: 'آپ کمیٹی کب شروع کرنا چاہتی ہیں؟ مثال: 2026-04-01',
    invalidDate: 'براہ کرم درست تاریخ درج کریں، مثال کے طور پر 2026-04-01۔',
    askPayoutPosition: 'آپ کس مہینے میں پوری رقم لینا چاہتی ہیں؟ کمیٹی کے اندر مہینے کا نمبر بتائیں۔',
    invalidPayout: 'براہ کرم 1 سے کل ممبرز تک درست مہینے کا نمبر درج کریں۔',
    summaryIntro: 'یہ آپ کی کمیٹی پلان کی سمری ہے۔',
    confirm: 'کیا آپ یہ پلان محفوظ کرنا چاہتی ہیں، دوبارہ شروع کرنا چاہتی ہیں، یا کسی مرحلے میں تبدیلی کرنا چاہتی ہیں؟',
    saved: 'آپ کا پلان اس سیشن کے لیے محفوظ ہو گیا ہے۔ اگر چاہیں تو restart بھی کہہ سکتی ہیں۔',
    restart: 'ہم نے دوبارہ آغاز کر دیا ہے۔ براہ کرم زبان منتخب کریں: English یا اردو۔',
    adjustPrompt: 'آپ کہہ سکتی ہیں: adjust amount، adjust members، adjust start date، یا adjust payout month۔',
    monthlyContribution: 'ہر ممبر ماہانہ ادا کرے گی',
    payoutDate: 'آپ کو رقم ملنے کی تاریخ ہوگی',
  },
};

export function createSession() {
  const session = createInitialSession();
  sessions.set(session.id, session);
  return session;
}

export function getSession(sessionId) {
  return sessions.get(sessionId);
}

export function resetSession(sessionId) {
  if (!sessions.has(sessionId)) {
    return null;
  }

  const session = createInitialSession(sessionId);
  sessions.set(sessionId, session);
  return session;
}

export function progressFromState(state, language = 'en') {
  const index = steps.findIndex((step) => step.state === state);
  const currentStep = index === -1 ? steps.length : index + 1;
  const active = steps[Math.min(Math.max(index, 0), steps.length - 1)];
  const label = active.labels[language] || active.labels.en;

  return {
    currentStep,
    totalSteps: steps.length,
    label,
  };
}

function createInitialSession(id = crypto.randomUUID()) {
  return {
    id,
    state: 'language',
    language: 'en',
    plan: {
      totalAmount: null,
      members: null,
      monthlyContribution: null,
      startDate: null,
      payoutPosition: null,
      payoutDate: null,
      contributedBeforePayout: null,
    },
    messages: [
      {
        role: 'assistant',
        text: copy.en.welcome,
      },
    ],
  };
}

export function processUserMessage(session, userText) {
  session.messages.push({ role: 'user', text: userText });

  if (isRestartCommand(userText)) {
    session.state = 'language';
    session.language = 'en';
    session.plan = emptyPlan();
    return assistantResponse(session, copy.en.restart);
  }

  const adjustState = getAdjustState(userText);
  if (adjustState) {
    session.state = adjustState;
    return assistantResponse(session, promptForState(session.language, session.state));
  }

  if (isSaveCommand(userText) && session.state === 'summary') {
    return assistantResponse(session, copy[session.language].saved, buildSummary(session));
  }

  switch (session.state) {
    case 'language':
      return handleLanguage(session, userText);
    case 'totalAmount':
      return handleAmount(session, userText);
    case 'members':
      return handleMembers(session, userText);
    case 'startDate':
      return handleStartDate(session, userText);
    case 'payoutPosition':
      return handlePayoutPosition(session, userText);
    case 'summary':
      return assistantResponse(
        session,
        `${copy[session.language].confirm} ${copy[session.language].adjustPrompt}`,
        buildSummary(session),
      );
    default:
      return assistantResponse(session, copy[session.language].welcome);
  }
}

function handleLanguage(session, userText) {
  const normalized = userText.toLowerCase();
  session.language = normalized.includes('urdu') || userText.includes('اردو') ? 'ur' : 'en';
  session.state = 'totalAmount';
  return assistantResponse(session, copy[session.language].askAmount);
}

function handleAmount(session, userText) {
  const amount = parsePositiveNumber(userText);
  if (!amount || amount < 1000 || amount > 10000000) {
    return assistantResponse(session, copy[session.language].invalidAmount);
  }

  session.plan.totalAmount = amount;
  session.state = 'members';
  return assistantResponse(session, copy[session.language].askMembers);
}

function handleMembers(session, userText) {
  const members = parsePositiveNumber(userText);
  if (!members || !Number.isInteger(members) || members < 2 || members > 50) {
    return assistantResponse(session, copy[session.language].invalidMembers);
  }

  session.plan.members = members;
  session.plan.monthlyContribution = session.plan.totalAmount / members;
  session.state = 'startDate';

  const languageCopy = copy[session.language];
  const contribution = `${languageCopy.monthlyContribution} ${formatCurrency(
    session.plan.monthlyContribution,
    session.language,
  )}. ${languageCopy.askStartDate}`;

  return assistantResponse(session, contribution);
}

function handleStartDate(session, userText) {
  const startDate = parseStartDate(userText);
  if (!startDate) {
    return assistantResponse(session, copy[session.language].invalidDate);
  }

  session.plan.startDate = startDate.toISOString();
  session.state = 'payoutPosition';
  return assistantResponse(session, copy[session.language].askPayoutPosition);
}

function handlePayoutPosition(session, userText) {
  const payoutPosition = parsePositiveNumber(userText);
  if (
    !payoutPosition ||
    !Number.isInteger(payoutPosition) ||
    payoutPosition < 1 ||
    payoutPosition > session.plan.members
  ) {
    return assistantResponse(session, copy[session.language].invalidPayout);
  }

  session.plan.payoutPosition = payoutPosition;

  const payoutDate = addMonths(new Date(session.plan.startDate), payoutPosition - 1);
  session.plan.payoutDate = payoutDate.toISOString();
  session.plan.contributedBeforePayout =
    session.plan.monthlyContribution * Math.max(payoutPosition - 1, 0);
  session.state = 'summary';

  const languageCopy = copy[session.language];
  const payoutText = `${languageCopy.payoutDate} ${formatDateForLanguage(
    payoutDate,
    session.language,
  )}. ${languageCopy.summaryIntro} ${languageCopy.confirm}`;

  return assistantResponse(session, payoutText, buildSummary(session));
}

function assistantResponse(session, reply, summary = null) {
  session.messages.push({ role: 'assistant', text: reply });
  return { reply, summary };
}

function buildSummary(session) {
  const plan = session.plan;
  return {
    totalAmount: formatCurrency(plan.totalAmount, session.language),
    members: plan.members,
    months: plan.members,
    monthlyContribution: formatCurrency(plan.monthlyContribution, session.language),
    startDate: formatDateForLanguage(new Date(plan.startDate), session.language),
    payoutPosition: plan.payoutPosition,
    payoutDate: formatDateForLanguage(new Date(plan.payoutDate), session.language),
    contributedBeforePayout: formatCurrency(plan.contributedBeforePayout, session.language),
  };
}

function promptForState(language, state) {
  return {
    totalAmount: copy[language].askAmount,
    members: copy[language].askMembers,
    startDate: copy[language].askStartDate,
    payoutPosition: copy[language].askPayoutPosition,
  }[state];
}

function isRestartCommand(text) {
  const normalized = text.toLowerCase();
  return normalized.includes('restart') || text.includes('دوبارہ');
}

function isSaveCommand(text) {
  const normalized = text.toLowerCase();
  return normalized.includes('save') || text.includes('محفوظ');
}

function getAdjustState(text) {
  const normalized = text.toLowerCase();
  if (!normalized.includes('adjust')) {
    return null;
  }

  if (normalized.includes('amount')) {
    return 'totalAmount';
  }

  if (normalized.includes('member')) {
    return 'members';
  }

  if (normalized.includes('start')) {
    return 'startDate';
  }

  if (normalized.includes('payout')) {
    return 'payoutPosition';
  }

  return null;
}

function emptyPlan() {
  return {
    totalAmount: null,
    members: null,
    monthlyContribution: null,
    startDate: null,
    payoutPosition: null,
    payoutDate: null,
    contributedBeforePayout: null,
  };
}

export function parsePositiveNumber(input) {
  const cleaned = String(input).replace(/[^\d.]/g, '');
  if (!cleaned) {
    return null;
  }

  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

export function parseStartDate(input) {
  const raw = String(input || '').trim();
  if (!raw) {
    return null;
  }

  const today = startOfDay(new Date());
  const relativeDate = parseRelativeDate(raw, today);
  if (relativeDate) {
    return relativeDate;
  }

  const explicitYear = /\b\d{4}\b/.test(raw);
  const candidates = [
    parseDelimitedDate(raw, today, explicitYear),
    parseNaturalDate(raw, today, explicitYear),
  ].filter(Boolean);

  return candidates[0] || null;
}

export function addMonths(date, months) {
  const result = new Date(date);
  result.setMonth(result.getMonth() + months);
  return result;
}

export function formatCurrency(amount, language = 'en') {
  return new Intl.NumberFormat(language === 'ur' ? 'ur-PK' : 'en-PK', {
    style: 'currency',
    currency: 'PKR',
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function formatDateForLanguage(date, language = 'en') {
  return new Intl.DateTimeFormat(language === 'ur' ? 'ur-PK' : 'en-PK', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function parseRelativeDate(input, today) {
  const normalized = input.trim().toLowerCase();
  if (normalized === 'today') {
    return cloneDate(today);
  }
  if (normalized === 'tomorrow') {
    return addDays(today, 1);
  }
  if (normalized === 'day after tomorrow') {
    return addDays(today, 2);
  }
  if (normalized === 'next week') {
    return addDays(today, 7);
  }
  if (normalized === 'next month') {
    return addMonths(today, 1);
  }

  return null;
}

function parseDelimitedDate(input, today, explicitYear) {
  const match = input.trim().match(/^(\d{1,4})[\/.\-](\d{1,2})[\/.\-](\d{1,4})$/);
  if (!match) {
    return null;
  }

  const first = Number(match[1]);
  const second = Number(match[2]);
  const third = Number(match[3]);
  const variants = [];

  if (match[1].length === 4) {
    variants.push(buildDate(first, second, third));
  } else if (match[3].length === 4) {
    variants.push(buildDate(third, second, first));
    variants.push(buildDate(third, first, second));
  } else {
    const year = normalizeYear(third);
    variants.push(buildDate(year, second, first));
    variants.push(buildDate(year, first, second));
  }

  return chooseDateCandidate(variants, today, explicitYear);
}

function parseNaturalDate(input, today, explicitYear) {
  const normalizedInput = input.trim().replace(/\bat\s+\d{1,2}(:\d{2})?\s*(am|pm)?\b/i, '').trim();
  if (!normalizedInput) {
    return null;
  }

  const parsed = new Date(normalizedInput);
  if (!isValidDate(parsed)) {
    return null;
  }

  const candidate = startOfDay(parsed);
  if (candidate >= today) {
    return candidate;
  }

  if (explicitYear) {
    return null;
  }

  const futureCandidate = buildDate(today.getFullYear() + 1, candidate.getMonth() + 1, candidate.getDate());
  return futureCandidate && futureCandidate >= today ? futureCandidate : null;
}

function chooseDateCandidate(variants, today, explicitYear) {
  const validCandidates = variants
    .filter(Boolean)
    .map((candidate) => startOfDay(candidate))
    .filter((candidate) => isValidDate(candidate));

  const futureCandidates = validCandidates.filter((candidate) => candidate >= today);
  if (futureCandidates.length > 0) {
    futureCandidates.sort((left, right) => left - right);
    return futureCandidates[0];
  }

  if (!explicitYear) {
    const rolledCandidates = validCandidates
      .map((candidate) => buildDate(today.getFullYear() + 1, candidate.getMonth() + 1, candidate.getDate()))
      .filter(Boolean)
      .filter((candidate) => candidate >= today);

    rolledCandidates.sort((left, right) => left - right);
    return rolledCandidates[0] || null;
  }

  return null;
}

function buildDate(year, month, day) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }

  const candidate = new Date(year, month - 1, day);
  if (
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== month - 1 ||
    candidate.getDate() !== day
  ) {
    return null;
  }

  return startOfDay(candidate);
}

function normalizeYear(year) {
  return year < 100 ? 2000 + year : year;
}

function startOfDay(date) {
  const normalized = new Date(date);
  normalized.setHours(0, 0, 0, 0);
  return normalized;
}

function cloneDate(date) {
  return new Date(date.getTime());
}

function addDays(date, days) {
  const result = cloneDate(date);
  result.setDate(result.getDate() + days);
  return result;
}

function isValidDate(date) {
  return date instanceof Date && !Number.isNaN(date.getTime());
}

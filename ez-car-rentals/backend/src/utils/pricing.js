/**
 * Authoritative server-side rental price calculation rules.
 * Mirrors frontend/js/calculator.js exactly so both homepage and detail
 * pages always produce identical prices verified by the backend.
 */

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function parseIsoDateOnly(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return dt;
}

export function todayUtcDateOnly() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function calculateRentalEstimate({ dailyRate, pickupDate, returnDate, additionalCharges = [] }) {
  const rate = Number(dailyRate);
  if (!Number.isFinite(rate) || rate <= 0) {
    return { valid: false, error: 'Invalid daily rental rate configured for this vehicle.' };
  }

  const start = parseIsoDateOnly(pickupDate);
  const end = parseIsoDateOnly(returnDate);
  if (!start || !end) {
    return { valid: false, error: 'Pickup and return dates must be valid YYYY-MM-DD dates.' };
  }

  const today = todayUtcDateOnly();
  if (start < today) {
    return { valid: false, error: 'Pickup date cannot be in the past.' };
  }

  const diffDays = Math.round((end - start) / MS_PER_DAY);
  if (diffDays <= 0) {
    return { valid: false, error: 'Return date must be later than the pickup date.' };
  }

  const baseTotal = diffDays * rate;
  const extrasTotal = Array.isArray(additionalCharges)
    ? additionalCharges.reduce((sum, item) => {
        const amt = Number(item?.amount || 0);
        return Number.isFinite(amt) && amt > 0 ? sum + amt : sum;
      }, 0)
    : 0;

  return {
    valid: true,
    pickupDate,
    returnDate,
    rentalDays: diffDays,
    chargeableDays: diffDays,
    dailyRate: rate,
    baseTotal,
    extrasTotal,
    estimatedTotal: baseTotal + extrasTotal,
    currency: 'LKR',
    isEstimate: true,
  };
}

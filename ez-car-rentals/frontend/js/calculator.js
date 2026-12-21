/**
 * Unified rental cost calculator rules shared by:
 *   1. Homepage Hero Rental Calculator
 *   2. Individual Rental Vehicle Details Calculator
 * Mirrors backend/src/utils/pricing.js identically.
 */
window.EZCalculator = (function () {
  const MS_PER_DAY = 24 * 60 * 60 * 1000;

  function parseIsoDateOnly(str) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str || '').trim());
    if (!m) return null;
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    const dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return dt;
  }

  function todayUtc() {
    const now = new Date();
    return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  }

  function compute(dailyRate, pickupDate, returnDate, additionalCharges = []) {
    const rate = Number(dailyRate);
    if (!Number.isFinite(rate) || rate <= 0) {
      return { valid: false, error: 'Selected vehicle does not have a valid daily rental rate.' };
    }
    const start = parseIsoDateOnly(pickupDate);
    const end = parseIsoDateOnly(returnDate);
    if (!start || !end) {
      return { valid: false, error: 'Please select valid pickup and return dates.' };
    }
    if (start < todayUtc()) {
      return { valid: false, error: 'Pickup date cannot be in the past.' };
    }
    const diffDays = Math.round((end - start) / MS_PER_DAY);
    if (diffDays <= 0) {
      return { valid: false, error: 'Return date must be later than the pickup date.' };
    }
    const baseTotal = diffDays * rate;
    const extrasTotal = Array.isArray(additionalCharges)
      ? additionalCharges.reduce((sum, item) => sum + Math.max(0, Number(item?.amount || 0)), 0)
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

  function formatDisplayDate(iso) {
    const dt = parseIsoDateOnly(iso);
    if (!dt) return iso;
    return dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  }

  return { compute, formatDisplayDate };
})();

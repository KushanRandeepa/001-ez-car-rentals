/**
 * Request body validation and sanitization utilities.
 */

export const VALID_CLASSIFICATIONS = ['rental', 'sale', 'both'];
export const VALID_RENTAL_STATUSES = ['available', 'rented', 'unavailable', 'reserved'];
export const VALID_SALE_STATUSES = ['available', 'sold', 'unavailable'];
export const VALID_INQUIRY_TYPES = ['rental', 'buying', 'general'];
export const VALID_INQUIRY_STATUSES = ['new', 'pending', 'contacted', 'completed'];

export function sanitizeString(val, maxLen = 500) {
  if (val === null || val === undefined) return '';
  return String(val).trim().slice(0, maxLen);
}

export function sanitizeNumber(val, { min = 0, max = 1_000_000_000, defaultValue = null } = {}) {
  if (val === '' || val === null || val === undefined) return defaultValue;
  const num = Number(val);
  if (!Number.isFinite(num)) return defaultValue;
  if (num < min || num > max) return defaultValue;
  return num;
}

export function isValidEmail(email) {
  if (!email || typeof email !== 'string') return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function isValidPhone(phone) {
  if (!phone || typeof phone !== 'string') return false;
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

export function validateVehiclePayload(body, isUpdate = false) {
  const errors = [];
  if (!body || typeof body !== 'object') {
    return { valid: false, errors: ['Request body must be a JSON object.'] };
  }

  const brand = sanitizeString(body.brand, 80);
  const model = sanitizeString(body.model, 100);
  const year = sanitizeNumber(body.year, { min: 1960, max: new Date().getUTCFullYear() + 1 });
  const classification = sanitizeString(body.classification || 'rental', 20).toLowerCase();

  if (!isUpdate || body.brand !== undefined) {
    if (!brand) errors.push('Brand is required.');
  }
  if (!isUpdate || body.model !== undefined) {
    if (!model) errors.push('Model is required.');
  }
  if (!isUpdate || body.year !== undefined) {
    if (year === null) errors.push('Valid manufacturing year is required.');
  }
  if (!isUpdate || body.classification !== undefined) {
    if (!VALID_CLASSIFICATIONS.includes(classification)) {
      errors.push('Classification must be rental, sale, or both.');
    }
  }

  const rentalDailyRate = body.rental?.dailyRate !== undefined
    ? sanitizeNumber(body.rental.dailyRate, { min: 100, max: 1_000_000 })
    : null;

  const salePrice = body.sale?.price !== undefined
    ? sanitizeNumber(body.sale.price, { min: 1000, max: 500_000_000 })
    : null;

  if (!isUpdate && (classification === 'rental' || classification === 'both') && rentalDailyRate === null) {
    errors.push('Daily rental rate is required for rental vehicles.');
  }
  if (!isUpdate && (classification === 'sale' || classification === 'both') && salePrice === null) {
    errors.push('Selling price is required for sale vehicles.');
  }

  if (body.availability?.rental && !VALID_RENTAL_STATUSES.includes(body.availability.rental)) {
    errors.push('Invalid rental availability status.');
  }
  if (body.availability?.sale && !VALID_SALE_STATUSES.includes(body.availability.sale)) {
    errors.push('Invalid sale availability status.');
  }

  if (errors.length) {
    return { valid: false, errors };
  }

  const specs = body.specs || {};
  const images = Array.isArray(body.images)
    ? body.images.slice(0, 20).map((img, idx) => ({
        key: sanitizeString(img.key, 300),
        url: sanitizeString(img.url, 600),
        alt: sanitizeString(img.alt || `${brand} ${model}`.trim(), 160),
        isPrimary: Boolean(img.isPrimary),
        order: Number.isFinite(Number(img.order)) ? Number(img.order) : idx,
      })).filter((img) => img.url)
    : [];

  if (images.length && !images.some((i) => i.isPrimary)) {
    images[0].isPrimary = true;
  }

  const normalized = {
    brand,
    model,
    year,
    registrationNumber: sanitizeString(body.registrationNumber, 40),
    showRegistrationPublicly: Boolean(body.showRegistrationPublicly),
    category: sanitizeString(body.category || 'Sedan', 50),
    classification,
    specs: {
      transmission: sanitizeString(specs.transmission || 'Automatic', 40),
      fuelType: sanitizeString(specs.fuelType || 'Petrol', 40),
      engineCapacity: sanitizeString(specs.engineCapacity, 40),
      passengerCapacity: sanitizeNumber(specs.passengerCapacity, { min: 1, max: 60, defaultValue: 5 }),
      mileage: sanitizeNumber(specs.mileage, { min: 0, max: 5_000_000, defaultValue: null }),
      airConditioning: specs.airConditioning !== false,
      color: sanitizeString(specs.color, 40),
      condition: sanitizeString(specs.condition || 'Used', 40),
      extras: Array.isArray(specs.extras) ? specs.extras.map((e) => sanitizeString(e, 60)).filter(Boolean).slice(0, 20) : [],
    },
    description: sanitizeString(body.description, 4000),
    rental: (classification === 'rental' || classification === 'both')
      ? {
          dailyRate: rentalDailyRate ?? 0,
          deposit: sanitizeNumber(body.rental?.deposit, { min: 0, max: 5_000_000, defaultValue: null }),
          mileageLimitPerDay: sanitizeNumber(body.rental?.mileageLimitPerDay, { min: 0, max: 10000, defaultValue: null }),
          additionalCharges: Array.isArray(body.rental?.additionalCharges)
            ? body.rental.additionalCharges.slice(0, 10).map((c) => ({
                label: sanitizeString(c.label, 80),
                amount: sanitizeNumber(c.amount, { min: 0, max: 1_000_000, defaultValue: 0 }),
              })).filter((c) => c.label)
            : [],
          terms: sanitizeString(body.rental?.terms, 2000),
        }
      : null,
    sale: (classification === 'sale' || classification === 'both')
      ? {
          price: salePrice ?? 0,
          negotiable: Boolean(body.sale?.negotiable),
          conditionNotes: sanitizeString(body.sale?.conditionNotes, 1500),
        }
      : null,
    availability: {
      rental: VALID_RENTAL_STATUSES.includes(body.availability?.rental)
        ? body.availability.rental
        : (classification === 'sale' ? 'unavailable' : 'available'),
      sale: VALID_SALE_STATUSES.includes(body.availability?.sale)
        ? body.availability.sale
        : (classification === 'rental' ? 'unavailable' : 'available'),
    },
    images,
    featuredRental: Boolean(body.featuredRental),
    featuredSale: Boolean(body.featuredSale),
    published: body.published !== false,
  };

  return { valid: true, data: normalized };
}

export function validateInquiryPayload(body) {
  const errors = [];
  if (!body || typeof body !== 'object') {
    return { valid: false, errors: ['Request body must be a JSON object.'] };
  }

  const name = sanitizeString(body.name, 120);
  const phone = sanitizeString(body.phone, 30);
  const email = sanitizeString(body.email, 160);
  const inquiryType = sanitizeString(body.inquiryType || 'general', 20).toLowerCase();
  const message = sanitizeString(body.message, 3000);

  if (!name || name.length < 2) errors.push('Customer name is required.');
  if (!isValidPhone(phone)) errors.push('A valid telephone number is required.');
  if (email && !isValidEmail(email)) errors.push('Please provide a valid email address.');
  if (!VALID_INQUIRY_TYPES.includes(inquiryType)) {
    errors.push('Inquiry type must be rental, buying, or general.');
  }
  if (!message || message.length < 5) errors.push('Please enter your inquiry message.');

  if (errors.length) return { valid: false, errors };

  return {
    valid: true,
    data: {
      name,
      phone,
      email,
      inquiryType,
      vehicleId: sanitizeString(body.vehicleId, 120) || null,
      vehicleName: sanitizeString(body.vehicleName, 160) || null,
      pickupDate: sanitizeString(body.pickupDate, 20) || null,
      returnDate: sanitizeString(body.returnDate, 20) || null,
      message,
      status: 'new',
    },
  };
}

// India Post Parcel (Retail) Shipping Calculator
// Origin: Hasthinapuram, Chromepet, Chennai, Tamil Nadu - 600064
// Effective: 01.08.2026 | Base rates exclude 18% GST

const ORIGIN = {
  name: 'GOODYGUYS Studio',
  area: 'Hasthinapuram, Chromepet',
  city: 'Chennai',
  state: 'Tamil Nadu',
  pincode: '600064'
};

const MAX_WEIGHT_GRAMS = 35000; // 35 kg max
const GST_RATE = 0.18;

// Base rates (INR, excl. 18% GST)
const SLABS = [
  { maxGrams: 500, label: 'Up to 500 g', rates: { local: 28, withinState: 65, zoneMetro: 70, otherStates: 72 } },
  { maxGrams: 1000, label: '501 – 1000 g', rates: { local: 48, withinState: 91, zoneMetro: 106, otherStates: 114 } },
  { maxGrams: 1500, label: '1001 – 1500 g', rates: { local: 60, withinState: 117, zoneMetro: 142, otherStates: 171 } },
  { maxGrams: 2000, label: '1501 – 2000 g', rates: { local: 87, withinState: 160, zoneMetro: 198, otherStates: 239 } },
  { maxGrams: 3000, label: '2001 – 3000 g', rates: { local: 116, withinState: 219, zoneMetro: 277, otherStates: 337 } },
  { maxGrams: 4000, label: '3001 – 4000 g', rates: { local: 145, withinState: 268, zoneMetro: 344, otherStates: 420 } },
  { maxGrams: 5000, label: '4001 – 5000 g', rates: { local: 174, withinState: 324, zoneMetro: 420, otherStates: 515 } }
];

const EXTRA_KG_RATE = {
  local: 30,
  withinState: 50,
  zoneMetro: 70,
  otherStates: 90
};

const METRO_PREFIXES = new Set(['560', '500', '400', '110', '700', '411', '380']);

function isValidIndianPincode(pin) {
  return /^[1-8]\d{5}$/.test(String(pin || '').trim());
}

function classifyZone(pincode) {
  const pin = String(pincode || '').trim();
  if (!isValidIndianPincode(pin)) return null;

  const prefix3 = pin.slice(0, 3);
  const p3Num = parseInt(prefix3, 10);

  // 1. Local: Core Chennai city metro PIN codes (600xxx)
  if (prefix3 === '600') {
    return { key: 'local', label: 'Local (Chennai Metro)' };
  }

  // 2. Within State: Tamil Nadu & Puducherry (601–643)
  if (p3Num >= 601 && p3Num <= 643) {
    return { key: 'withinState', label: 'Within State (TN / Puducherry)' };
  }

  // 3. Zone / Metro: Major Indian metro cities
  if (METRO_PREFIXES.has(prefix3)) {
    return { key: 'zoneMetro', label: 'Zone / Metro' };
  }

  // 4. Other States: All remaining Indian PIN codes
  return { key: 'otherStates', label: 'Other States' };
}

function getItemUnitWeightGrams(product) {
  if (!product) return 150;
  const cat = String(product.category || '').toLowerCase();
  const type = String(product.customizerType || '').toLowerCase();
  if (cat.includes('keychain') || type.includes('keychain') || type === 'acrylic-cut') return 60;
  if (cat.includes('mug') || type === 'mug') return 420;
  if (cat.includes('t-shirt') || type === 'tshirt') return 260;
  if (cat.includes('mousepad') || type === 'mousepad') return 220;
  if (type.includes('lamp')) return 450;
  if (type === 'desk-plaque') return 500;
  return 200;
}

function estimateCartWeightGrams(cartItems, products = []) {
  if (!Array.isArray(cartItems) || cartItems.length === 0) return 150;
  let total = 0;
  for (const item of cartItems) {
    const product = item.product || products.find(p => p.id === item.productId);
    const qty = Math.max(1, parseInt(item.quantity, 10) || 1);
    total += getItemUnitWeightGrams(product) * qty;
  }
  // Add lightweight packaging allowance (bubble wrap + box/mailer)
  total += 60;
  return Math.min(MAX_WEIGHT_GRAMS, Math.max(100, total));
}

function calculateIndiaPostShipping(pincode, weightGrams = 250) {
  const zone = classifyZone(pincode);
  if (!zone) {
    return { valid: false, error: 'Please enter a valid 6-digit Indian PIN code (starting with 1–8).' };
  }

  const w = Math.max(1, Math.min(MAX_WEIGHT_GRAMS, Math.round(Number(weightGrams) || 250)));
  let baseRate = 0;
  let slabLabel = '';

  const matchedSlab = SLABS.find(s => w <= s.maxGrams);
  if (matchedSlab) {
    baseRate = matchedSlab.rates[zone.key];
    slabLabel = matchedSlab.label;
  } else {
    // Above 5000 g: round up any partial kg to the next full 1 kg
    const extraKg = Math.ceil((w - 5000) / 1000);
    const base5kg = SLABS[SLABS.length - 1].rates[zone.key];
    baseRate = base5kg + extraKg * EXTRA_KG_RATE[zone.key];
    slabLabel = `${(5 + extraKg)} kg (${extraKg} addl. kg)`;
  }

  const gst = Math.round(baseRate * GST_RATE * 100) / 100;
  const totalFee = Math.round((baseRate + gst) * 100) / 100;

  return {
    valid: true,
    origin: ORIGIN,
    pincode: String(pincode).trim(),
    zoneKey: zone.key,
    zoneLabel: zone.label,
    weightGrams: w,
    slabLabel,
    baseRate,
    gst,
    totalFee,
    estimatedDelivery: '4–7+ working days (India Post Parcel, tracked)'
  };
}

module.exports = {
  ORIGIN,
  MAX_WEIGHT_GRAMS,
  GST_RATE,
  SLABS,
  EXTRA_KG_RATE,
  isValidIndianPincode,
  classifyZone,
  getItemUnitWeightGrams,
  estimateCartWeightGrams,
  calculateIndiaPostShipping
};

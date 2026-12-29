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
  if (Number(product.weightGrams) > 0) return Number(product.weightGrams);
  const cat = String(product.category || '').toLowerCase();
  const type = String(product.customizerType || '').toLowerCase();
  if (cat.includes('keychain') || type.includes('keychain') || type === 'acrylic-cut') return 10;
  if (cat.includes('mug') || type === 'mug') return 280;
  if (cat.includes('t-shirt') || type === 'tshirt') return 300;
  if (cat.includes('mousepad') || type === 'mousepad') return 70;
  if (type.includes('lamp')) return 350;
  if (type === 'desk-plaque') return 400;
  return 200;
}

function estimateCartWeightGrams(cartItems, products = []) {
  if (!Array.isArray(cartItems) || cartItems.length === 0) return 50;
  let total = 0;
  for (const item of cartItems) {
    const product = item.product || products.find(p => p.id === item.productId);
    const qty = Math.max(1, parseInt(item.quantity, 10) || 1);
    total += getItemUnitWeightGrams(product) * qty;
  }
  // Light packaging allowance (bubble wrap + mailer/box)
  total += total <= 100 ? 20 : 40;
  return Math.min(MAX_WEIGHT_GRAMS, Math.max(20, total));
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
    method: 'india_post',
    methodLabel: 'India Post Parcel (Retail)',
    origin: ORIGIN,
    pincode: String(pincode).trim(),
    zoneKey: zone.key,
    zoneLabel: zone.label,
    weightGrams: w,
    slabLabel,
    baseRate,
    addOnTotal: 0,
    gst,
    totalFee,
    estimatedDelivery: '4–7+ working days from dispatch (India Post Parcel, tracked)'
  };
}

// Speed Post Parcel (Standard Express) - Effective 01.08.2026
function getSpeedPostEta(zoneKey) {
  switch (zoneKey) {
    case 'local': return '1–2 days from dispatch (Local Chennai Metro)';
    case 'withinState': return '1–4 days from dispatch (Within State — TN)';
    case 'zoneMetro': return '1–3 days from dispatch (Metro to Metro)';
    default: return '4–5 working days from dispatch (Rest of India)';
  }
}

function calculateSpeedPostShipping(pincode, weightGrams = 250, options = {}) {
  const zone = classifyZone(pincode);
  if (!zone) {
    return { valid: false, error: 'Please enter a valid 6-digit Indian PIN code (starting with 1–8).' };
  }

  const w = Math.max(1, Math.min(MAX_WEIGHT_GRAMS, Math.round(Number(weightGrams) || 250)));
  const isLocal = zone.key === 'local';
  let baseRate = 0;
  let slabLabel = '';

  if (w <= 500) {
    baseRate = isLocal ? 28 : 90;
    slabLabel = 'Up to 500 g';
  } else if (w <= 1000) {
    baseRate = isLocal ? 48 : 143;
    slabLabel = '501 – 1000 g';
  } else {
    const extraKg = Math.ceil((w - 1000) / 1000);
    baseRate = (isLocal ? 48 : 143) + extraKg * (isLocal ? 30 : 50);
    slabLabel = `${1 + extraKg} kg (${extraKg} addl. kg est.)`;
  }

  let addOnTotal = 0;
  if (options.otp) addOnTotal += 5;
  if (options.registration) addOnTotal += 5;

  const taxableBase = baseRate + addOnTotal;
  const gst = Math.round(taxableBase * GST_RATE * 100) / 100;
  const totalFee = Math.round((taxableBase + gst) * 100) / 100;

  return {
    valid: true,
    method: 'speed_post',
    methodLabel: 'Speed Post Parcel (Express)',
    origin: ORIGIN,
    pincode: String(pincode).trim(),
    zoneKey: zone.key,
    zoneLabel: zone.label,
    weightGrams: w,
    slabLabel,
    baseRate,
    addOnTotal,
    gst,
    totalFee,
    estimatedDelivery: getSpeedPostEta(zone.key)
  };
}

// 24 Speed Post & 48 Speed Post (Guaranteed Time-Bound Express, up to 500g)
const SPEED_TIME_BOUND_RATES = {
  speed_post_24: {
    label: '24 Speed Post (Next-Day Express)',
    eta: '1 day (Next Day) from dispatch',
    slabs: [
      { maxGrams: 50, label: 'Up to 50 g', local: 38, upTo200: 94, midRange: 94 },
      { maxGrams: 250, label: '51 – 250 g', local: 48, upTo200: 118, midRange: 126 },
      { maxGrams: 500, label: '251 – 500 g', local: 56, upTo200: null, midRange: 150 }
    ]
  },
  speed_post_48: {
    label: '48 Speed Post (2-Day Express)',
    eta: '2 days from dispatch',
    slabs: [
      { maxGrams: 50, label: 'Up to 50 g', local: 61, upTo200: 61, midRange: 61 },
      { maxGrams: 250, label: '51 – 250 g', local: 77, upTo200: 77, midRange: 82 },
      { maxGrams: 500, label: '251 – 500 g', local: 91, upTo200: null, midRange: 98 }
    ]
  }
};

function calculateTimeBoundSpeedPost(method, pincode, weightGrams = 250) {
  const cfg = SPEED_TIME_BOUND_RATES[method];
  if (!cfg) return { valid: false, error: 'Unsupported Speed Post tier.' };

  const zone = classifyZone(pincode);
  if (!zone) {
    return { valid: false, error: 'Please enter a valid 6-digit Indian PIN code (starting with 1–8).' };
  }

  const w = Math.max(1, Math.round(Number(weightGrams) || 250));
  if (w > 500) {
    return {
      valid: false,
      unavailable: true,
      method,
      methodLabel: cfg.label,
      error: `${cfg.label} is only available up to 500 g (your cart is ~${w} g). Please choose Standard Speed Post Parcel or India Post.`
    };
  }

  const slab = cfg.slabs.find(s => w <= s.maxGrams);
  const tierKey = zone.key === 'local' ? 'local' : zone.key === 'withinState' ? 'upTo200' : 'midRange';
  const baseRate = slab ? slab[tierKey] : null;

  if (baseRate === null) {
    return {
      valid: false,
      unavailable: true,
      method,
      methodLabel: cfg.label,
      error: `${cfg.label} for ${slab.label} (${zone.label}) requires post office rate confirmation. Please choose Standard Speed Post Parcel or contact seller.`
    };
  }

  const gst = Math.round(baseRate * GST_RATE * 100) / 100;
  const totalFee = Math.round((baseRate + gst) * 100) / 100;

  return {
    valid: true,
    method,
    methodLabel: cfg.label,
    origin: ORIGIN,
    pincode: String(pincode).trim(),
    zoneKey: zone.key,
    zoneLabel: zone.label,
    weightGrams: w,
    slabLabel: slab.label,
    baseRate,
    addOnTotal: 0,
    gst,
    totalFee,
    estimatedDelivery: `${cfg.eta} (Includes free OTP delivery)`
  };
}

function calculateShippingOption(method, pincode, weightGrams = 250, options = {}) {
  if (method === 'speed_post') return calculateSpeedPostShipping(pincode, weightGrams, options);
  if (method === 'speed_post_24' || method === 'speed_post_48') {
    return calculateTimeBoundSpeedPost(method, pincode, weightGrams);
  }
  return calculateIndiaPostShipping(pincode, weightGrams);
}

module.exports = {
  ORIGIN,
  MAX_WEIGHT_GRAMS,
  GST_RATE,
  SLABS,
  EXTRA_KG_RATE,
  SPEED_TIME_BOUND_RATES,
  isValidIndianPincode,
  classifyZone,
  getItemUnitWeightGrams,
  estimateCartWeightGrams,
  calculateIndiaPostShipping,
  calculateSpeedPostShipping,
  calculateTimeBoundSpeedPost,
  calculateShippingOption
};

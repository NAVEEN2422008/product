const express = require('express');
const cookieSession = require('cookie-session');
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const multer = require('multer');
const fb = require('./firebase');
const mailer = require('./mailer');
const shipping = require('./shipping');

const app = express();
const PORT = process.env.PORT || 3000;
const IS_PROD = process.env.NODE_ENV === 'production' || !!process.env.VERCEL;
if (IS_PROD) {
  app.set('trust proxy', 1);
}
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || (IS_PROD ? null : 'goodyguys@admin2026');
const SESSION_SECRET = process.env.SESSION_SECRET || (IS_PROD ? crypto.randomBytes(32).toString('hex') : 'goodyguys-dev-session-secret-local');
if (IS_PROD && (!process.env.ADMIN_PASSWORD || !process.env.SESSION_SECRET)) {
  console.error('[Security Warning] ADMIN_PASSWORD or SESSION_SECRET is missing in production environment!');
}

// CWE-200: Disable X-Powered-By header
app.disable('x-powered-by');

// ============================================================================
// STORAGE & RUNTIME RESILIENCE (Fix for Netlify / AWS Lambda Read-Only EROFS)
// ============================================================================
const isServerless = !!(
  process.env.NETLIFY ||
  process.env.AWS_LAMBDA_FUNCTION_NAME ||
  process.env.LAMBDA_TASK_ROOT ||
  process.env.VERCEL
);

const BUNDLED_DATA_DIR = path.join(__dirname, 'data');
const BUNDLED_UPLOAD_DIR = path.join(__dirname, 'public', 'uploads');

let isLocalWritable = true;
try {
  const probeFile = path.join(BUNDLED_DATA_DIR, '.probe_write_' + Date.now());
  fs.writeFileSync(probeFile, 'ok');
  fs.unlinkSync(probeFile);
} catch (e) {
  isLocalWritable = false;
}

// In read-only serverless lambdas (Netlify), write data to /tmp
const WRITABLE_DATA_DIR = (isServerless || !isLocalWritable)
  ? path.join(os.tmpdir(), 'goodyguys_data')
  : BUNDLED_DATA_DIR;

const WRITABLE_UPLOAD_DIR = (isServerless || !isLocalWritable)
  ? path.join(os.tmpdir(), 'goodyguys_uploads')
  : BUNDLED_UPLOAD_DIR;

try {
  if (!fs.existsSync(WRITABLE_DATA_DIR)) {
    fs.mkdirSync(WRITABLE_DATA_DIR, { recursive: true });
  }
} catch (err) {
  console.warn('[Storage] Could not create WRITABLE_DATA_DIR:', err.message);
}

try {
  if (!fs.existsSync(WRITABLE_UPLOAD_DIR)) {
    fs.mkdirSync(WRITABLE_UPLOAD_DIR, { recursive: true });
  }
} catch (err) {
  console.warn('[Storage] Could not create WRITABLE_UPLOAD_DIR:', err.message);
}

// In-memory cache ensures no EROFS crash and guarantees process-level data availability
let memoryProducts = null;
let memorySuggestions = null;
let memoryOrders = null;
let memoryCustomers = null;
const memoryVectorDesigns = new Map();

const getFilePath = (fileName) => {
  const targetPath = path.join(WRITABLE_DATA_DIR, fileName);
  const bundledPath = path.join(BUNDLED_DATA_DIR, fileName);

  if (targetPath !== bundledPath && !fs.existsSync(targetPath)) {
    if (fs.existsSync(bundledPath)) {
      try {
        fs.writeFileSync(targetPath, fs.readFileSync(bundledPath, 'utf-8'), 'utf-8');
      } catch (err) {
        return bundledPath;
      }
    }
  }
  return targetPath;
};

const getProducts = () => {
  if (memoryProducts) return memoryProducts;
  try {
    const fPath = getFilePath('products.json');
    const data = JSON.parse(fs.readFileSync(fPath, 'utf-8'));
    memoryProducts = Array.isArray(data) ? data : [];
    return memoryProducts;
  } catch (err) {
    try {
      const bundled = path.join(BUNDLED_DATA_DIR, 'products.json');
      memoryProducts = JSON.parse(fs.readFileSync(bundled, 'utf-8'));
      return memoryProducts;
    } catch (e2) {
      memoryProducts = [];
      return memoryProducts;
    }
  }
};

const saveProducts = (data) => {
  memoryProducts = data;
  try {
    const fPath = path.join(WRITABLE_DATA_DIR, 'products.json');
    fs.writeFileSync(fPath, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[Storage Warning] products.json write failed (kept in memory):', err.message);
  }
};

const getSuggestions = () => {
  if (memorySuggestions) return memorySuggestions;
  try {
    const fPath = getFilePath('suggestions.json');
    const data = JSON.parse(fs.readFileSync(fPath, 'utf-8'));
    memorySuggestions = Array.isArray(data) ? data : [];
    return memorySuggestions;
  } catch (err) {
    try {
      const bundled = path.join(BUNDLED_DATA_DIR, 'suggestions.json');
      memorySuggestions = JSON.parse(fs.readFileSync(bundled, 'utf-8'));
      return memorySuggestions;
    } catch (e2) {
      memorySuggestions = [];
      return memorySuggestions;
    }
  }
};

const saveSuggestions = (data) => {
  memorySuggestions = data;
  try {
    const fPath = path.join(WRITABLE_DATA_DIR, 'suggestions.json');
    fs.writeFileSync(fPath, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[Storage Warning] suggestions.json write failed (kept in memory):', err.message);
  }
};

const getOrders = () => {
  if (memoryOrders) return memoryOrders;
  try {
    const fPath = getFilePath('orders.json');
    const data = JSON.parse(fs.readFileSync(fPath, 'utf-8'));
    memoryOrders = Array.isArray(data) ? data : [];
    return memoryOrders;
  } catch (err) {
    try {
      const bundled = path.join(BUNDLED_DATA_DIR, 'orders.json');
      memoryOrders = JSON.parse(fs.readFileSync(bundled, 'utf-8'));
      return memoryOrders;
    } catch (e2) {
      memoryOrders = [];
      return memoryOrders;
    }
  }
};

const saveOrders = (data) => {
  memoryOrders = data;
  try {
    const fPath = path.join(WRITABLE_DATA_DIR, 'orders.json');
    fs.writeFileSync(fPath, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[Storage Warning] orders.json write failed (kept in memory):', err.message);
  }
};

const getCustomers = () => {
  if (memoryCustomers) return memoryCustomers;
  try {
    const fPath = getFilePath('customers.json');
    const data = JSON.parse(fs.readFileSync(fPath, 'utf-8'));
    memoryCustomers = Array.isArray(data) ? data : [];
    return memoryCustomers;
  } catch (err) {
    try {
      const bundled = path.join(BUNDLED_DATA_DIR, 'customers.json');
      memoryCustomers = JSON.parse(fs.readFileSync(bundled, 'utf-8'));
      return memoryCustomers;
    } catch (e2) {
      memoryCustomers = [];
      return memoryCustomers;
    }
  }
};

const saveCustomers = (data) => {
  memoryCustomers = data;
  try {
    const fPath = path.join(WRITABLE_DATA_DIR, 'customers.json');
    fs.writeFileSync(fPath, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[Storage Warning] customers.json write failed (kept in memory):', err.message);
  }
};

// Cryptographic Password Hashing (PBKDF2-SHA256, 600,000 iterations + transparent legacy upgrade)
const PBKDF2_ITERATIONS = 600000;
const hashPassword = (password) => {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, 32, 'sha256').toString('hex');
  return { salt, hash, hashVersion: 'pbkdf2_sha256_600k' };
};

const verifyPassword = (password, salt, storedHash, hashVersion) => {
  if (!password || !salt || !storedHash) return false;
  const isModern = hashVersion === 'pbkdf2_sha256_600k';
  const derived = isModern
    ? crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, 32, 'sha256')
    : crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512');
  const expected = Buffer.from(storedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
};

// Magic-byte verification for uploaded images (prevents spoofed MIME/extension)
const isValidImageMagicBytes = (filePath) => {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(12);
    const bytesRead = fs.readSync(fd, buf, 0, 12, 0);
    fs.closeSync(fd);
    if (bytesRead < 4) return false;
    // JPEG: FF D8 FF
    if (buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF) return true;
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) return true;
    // GIF: GIF8
    if (buf.slice(0, 4).toString('ascii') === 'GIF8') return true;
    // WEBP: RIFF....WEBP
    if (bytesRead >= 12 && buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP') return true;
    return false;
  } catch (_) {
    return false;
  }
};

// Strip executable script vectors from stored/served SVG previews
const sanitizeSvg = (svg) => {
  if (typeof svg !== 'string') return '';
  return svg
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son\w+\s*=\s*(['"])[\s\S]*?\1/gi, '')
    .replace(/javascript:/gi, '');
};

// Sliding-window IP rate limiter
const rateLimitStore = new Map();
const createRateLimiter = ({ windowMs = 10 * 60 * 1000, max = 15, message = 'Too many requests. Please wait a few minutes and try again.' } = {}) => {
  return (req, res, next) => {
    const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || '127.0.0.1';
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    let entry = rateLimitStore.get(key);
    if (!entry || now > entry.resetAt) {
      entry = { count: 1, resetAt: now + windowMs };
      rateLimitStore.set(key, entry);
      return next();
    }
    entry.count += 1;
    if (entry.count > max) {
      if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
        return res.status(429).json({ ok: false, error: message });
      }
      return res.status(429).send(message);
    }
    next();
  };
};

// Check UTR uniqueness across existing orders
const isUtrAlreadyUsed = async (utr) => {
  if (!utr) return false;
  const clean = String(utr).trim();
  const localOrders = getOrders();
  if (localOrders.some(o => o.upiTransactionId === clean || o.deliveryUpiTransactionId === clean)) {
    return true;
  }
  if (fb.isFirebaseEnabled()) {
    try {
      const cloudOrders = await fb.getOrdersFromFirebase();
      if (Array.isArray(cloudOrders) && cloudOrders.some(o => o.upiTransactionId === clean || o.deliveryUpiTransactionId === clean)) {
        return true;
      }
    } catch (_) {}
  }
  return false;
};

// Customer Data Lookup & Persistence across Firestore + Local Storage
const findCustomerByEmail = async (email) => {
  if (!email) return null;
  const cleanEmail = email.toLowerCase().trim();

  // 1. Cloud Firestore lookup
  if (fb.isFirebaseEnabled()) {
    try {
      const cloudCust = await fb.getCustomerByEmailFromFirebase(cleanEmail);
      if (cloudCust) return cloudCust;
    } catch (err) {
      console.warn('[Customer Cloud Lookup Warning]:', err.message);
    }
  }

  // 2. Local fallback lookup
  const customers = getCustomers();
  return customers.find(c => c.email.toLowerCase() === cleanEmail) || null;
};

const saveCustomer = async (customer) => {
  if (!customer || !customer.email) return;
  const cleanEmail = customer.email.toLowerCase().trim();
  customer.email = cleanEmail;

  // Local write
  const customers = getCustomers();
  const idx = customers.findIndex(c => c.email.toLowerCase() === cleanEmail);
  if (idx >= 0) {
    customers[idx] = { ...customers[idx], ...customer };
  } else {
    customers.push(customer);
  }
  saveCustomers(customers);

  // Cloud write
  if (fb.isFirebaseEnabled()) {
    try {
      await fb.saveCustomerToFirebase(customer);
    } catch (err) {
      console.warn('[Customer Cloud Save Warning]:', err.message);
    }
  }
};

const saveCustomerDesign = async (email, designItem) => {
  if (!email || !designItem) return;
  const cleanEmail = email.toLowerCase().trim();

  // Local write
  const customers = getCustomers();
  const cust = customers.find(c => c.email.toLowerCase() === cleanEmail);
  if (cust) {
    if (!Array.isArray(cust.savedDesigns)) cust.savedDesigns = [];
    const isDup = cust.savedDesigns.some(d =>
      (designItem.designId && d.designId === designItem.designId) ||
      (!designItem.designId &&
        d.productId === designItem.productId &&
        d.customText === designItem.customText &&
        d.customImagePath === designItem.customImagePath &&
        d.shape === designItem.shape &&
        d.size === designItem.size)
    );
    if (!isDup) {
      cust.savedDesigns.unshift({
        ...designItem,
        savedAt: new Date().toISOString()
      });
      saveCustomers(customers);
    }
  }

  // Cloud write
  if (fb.isFirebaseEnabled()) {
    try {
      await fb.saveCustomerDesignToFirebase(cleanEmail, designItem);
    } catch (err) {
      console.warn('[Customer Design Cloud Save Warning]:', err.message);
    }
  }
};

const saveVectorDesign = async (designObj) => {
  if (!designObj || !designObj.id) return;
  memoryVectorDesigns.set(designObj.id, designObj);
  try {
    const fPath = getFilePath('vector_designs.json');
    let all = {};
    if (fs.existsSync(fPath)) {
      try { all = JSON.parse(fs.readFileSync(fPath, 'utf-8')) || {}; } catch (_) { all = {}; }
    }
    all[designObj.id] = designObj;
    fs.writeFileSync(fPath, JSON.stringify(all), 'utf-8');
  } catch (err) {
    console.warn('[Storage Warning] vector_designs.json write failed (kept in memory):', err.message);
  }
  if (fb.isFirebaseEnabled()) {
    await fb.saveVectorDesignToFirebase(designObj);
  }
};

const getVectorDesign = async (designId) => {
  if (!designId) return null;
  if (memoryVectorDesigns.has(designId)) return memoryVectorDesigns.get(designId);
  try {
    const fPath = getFilePath('vector_designs.json');
    if (fs.existsSync(fPath)) {
      const all = JSON.parse(fs.readFileSync(fPath, 'utf-8')) || {};
      if (all[designId]) {
        memoryVectorDesigns.set(designId, all[designId]);
        return all[designId];
      }
    }
  } catch (_) {}
  if (fb.isFirebaseEnabled()) {
    const cloud = await fb.getVectorDesignFromFirebase(designId);
    if (cloud) {
      memoryVectorDesigns.set(designId, cloud);
      return cloud;
    }
  }
  return null;
};

const getCustomerOrders = async (email) => {
  if (!email) return [];
  const cleanEmail = email.toLowerCase().trim();

  // Try Firebase first
  if (fb.isFirebaseEnabled()) {
    try {
      const cloudOrders = await fb.getCustomerOrdersFromFirebase(cleanEmail);
      if (cloudOrders && cloudOrders.length > 0) return cloudOrders;
    } catch (err) {
      console.warn('[Customer Orders Cloud Lookup Warning]:', err.message);
    }
  }

  // Fallback to local orders
  const orders = getOrders();
  return orders
    .filter(o => o.customer && o.customer.email && o.customer.email.toLowerCase() === cleanEmail)
    .sort((a, b) => new Date(b.createdAt || b.date || 0) - new Date(a.createdAt || a.date || 0));
};

const deleteCustomer = async (email) => {
  if (!email) return;
  const cleanEmail = email.toLowerCase().trim();

  // Local write
  const customers = getCustomers();
  const filtered = customers.filter(c => c.email.toLowerCase() !== cleanEmail);
  saveCustomers(filtered);

  // Cloud write
  if (fb.isFirebaseEnabled()) {
    try {
      await fb.deleteCustomerFromFirebase(cleanEmail);
    } catch (err) {
      console.warn('[Customer Cloud Delete Warning]:', err.message);
    }
  }
};

// ============================================================================
// MULTER FILE UPLOAD WITH STRICT VALIDATION
// ============================================================================
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    try {
      if (!fs.existsSync(WRITABLE_UPLOAD_DIR)) {
        fs.mkdirSync(WRITABLE_UPLOAD_DIR, { recursive: true });
      }
      cb(null, WRITABLE_UPLOAD_DIR);
    } catch (err) {
      cb(null, os.tmpdir());
    }
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const rawExt = path.extname(file.originalname).toLowerCase();
    const ext = ALLOWED_EXTENSIONS.has(rawExt) ? rawExt : '.png';
    cb(null, 'custom-' + uniqueSuffix + ext);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_MIME_TYPES.has(file.mimetype) && ALLOWED_EXTENSIONS.has(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file format. Only JPG, PNG, WEBP, and GIF images are supported.'));
    }
  }
});

// ============================================================================
// VIEW ENGINE & SECURITY MIDDLEWARE
// ============================================================================
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Security Headers Middleware (CWE-693 defense-in-depth & Content-Security-Policy)
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://unpkg.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https://api.qrserver.com https://images.unsplash.com; connect-src 'self' https://cdn.jsdelivr.net https://unpkg.com; frame-ancestors 'self'; form-action 'self'"
  );
  next();
});

// Static Assets & Service Worker Caching (JAMstack Local Performance)
app.use((req, res, next) => {
  if (req.path === '/sw.js') {
    res.setHeader('Service-Worker-Allowed', '/');
    res.setHeader('Cache-Control', 'no-cache');
  }
  next();
});

app.use('/vendor/three', express.static(path.join(__dirname, 'node_modules/three/build')));
app.use('/vendor/three-addons', express.static(path.join(__dirname, 'node_modules/three/examples/jsm')));

app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: process.env.NODE_ENV === 'production' ? '1d' : 0,
  setHeaders: (res, filePath) => {
    if (process.env.NODE_ENV === 'production') {
      if (filePath.endsWith('.css') || filePath.endsWith('.js') || filePath.endsWith('.jpg') || filePath.endsWith('.png') || filePath.endsWith('.svg')) {
        res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
      }
    } else {
      // Local development: completely disable cache so all changes appear instantly
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
  }
}));
// Protected Uploads Route: only Admin, owning customer, or current session cart/lastOrder may access
const isUploadAuthorized = async (req, filename) => {
  if (req.session.isAdmin) return true;
  const targetPath = '/uploads/' + filename;

  const cartHas = (req.session.cart || []).some(item =>
    item.customImagePath === targetPath ||
    (Array.isArray(item.customImagesList) && item.customImagesList.some(img => img.path === targetPath))
  );
  if (cartHas) return true;

  if (req.session.lastOrder) {
    if (req.session.lastOrder.paymentProofFile === targetPath) return true;
    const lastHas = (req.session.lastOrder.items || []).some(item =>
      item.customImagePath === targetPath ||
      (Array.isArray(item.customImagesList) && item.customImagesList.some(img => img.path === targetPath))
    );
    if (lastHas) return true;
  }

  if (req.session.customer && req.session.customer.email) {
    const email = req.session.customer.email.toLowerCase();
    const orders = await getCustomerOrders(email);
    const orderHas = (orders || []).some(o =>
      o.paymentProofFile === targetPath ||
      (o.items || []).some(item =>
        item.customImagePath === targetPath ||
        (Array.isArray(item.customImagesList) && item.customImagesList.some(img => img.path === targetPath))
      )
    );
    if (orderHas) return true;

    const cust = await findCustomerByEmail(email);
    const designHas = (cust?.savedDesigns || []).some(d => d.customImagePath === targetPath);
    if (designHas) return true;
  }
  return false;
};

app.get('/uploads/:filename', async (req, res) => {
  const safeName = path.basename(String(req.params.filename || ''));
  if (!/^[a-zA-Z0-9._-]+$/.test(safeName)) {
    return res.status(400).send('Invalid file name');
  }
  const allowed = await isUploadAuthorized(req, safeName);
  if (!allowed) {
    return res.status(403).send('Access denied');
  }
  const writablePath = path.join(WRITABLE_UPLOAD_DIR, safeName);
  const bundledPath = path.join(BUNDLED_UPLOAD_DIR, safeName);
  const resolved = fs.existsSync(writablePath) ? writablePath : (fs.existsSync(bundledPath) ? bundledPath : null);
  if (!resolved) return res.status(404).send('File not found');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(resolved);
});

app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.json({ limit: '10mb' }));

// Client Session (Signed Cookie)
app.use(cookieSession({
  name: 'session',
  secret: SESSION_SECRET,
  httpOnly: true,
  secure: IS_PROD,
  sameSite: 'lax',
  maxAge: 7 * 24 * 60 * 60 * 1000
}));

// Global session helper middleware
app.use((req, res, next) => {
  if (!req.session.cart) req.session.cart = [];
  if (!req.session.orders) req.session.orders = [];
  res.locals.cartCount = req.session.cart.reduce((sum, item) => sum + item.quantity, 0);
  res.locals.isAdmin = !!req.session.isAdmin;
  res.locals.customer = req.session.customer || null;
  res.locals.pendingCartItem = req.session.pendingCartItem || null;
  res.locals.siteBaseUrl = 'https://goodyguys.vercel.app';
  res.locals.canonical = `https://goodyguys.vercel.app${req.path === '/' ? '' : req.path}`;
  next();
});

// ============================================================================
// SEO & ROBOTS ROUTES
// ============================================================================
app.get('/robots.txt', (req, res) => {
  res.type('text/plain');
  res.sendFile(path.join(__dirname, 'public', 'robots.txt'));
});

app.get('/sitemap.xml', (req, res) => {
  res.type('application/xml');
  res.sendFile(path.join(__dirname, 'public', 'sitemap.xml'));
});

// Shortcut alias for search
app.get('/search', (req, res) => {
  const q = req.query.q || req.query.search || '';
  res.redirect(`/products${q ? `?search=${encodeURIComponent(q)}` : ''}`);
});

// ============================================================================
// LEGAL & COMPLIANCE ROUTES (Pre-Launch 35-Item Checklist)
// ============================================================================
app.get('/privacy', (req, res) => {
  res.render('privacy', {
    title: 'Privacy Policy & Data Protection | GOODYGUYS Studio',
    canonical: 'https://goodyguys.vercel.app/privacy'
  });
});

app.get('/terms', (req, res) => {
  res.render('terms', {
    title: 'Terms of Service & Creator Guidelines | GOODYGUYS',
    canonical: 'https://goodyguys.vercel.app/terms'
  });
});

app.get('/refund-policy', (req, res) => {
  res.render('refund-policy', {
    title: 'Refund, Replacement & Cancellation Policy | GOODYGUYS',
    canonical: 'https://goodyguys.vercel.app/refund-policy'
  });
});

app.get('/shipping-policy', (req, res) => {
  res.render('shipping-policy', {
    title: 'Shipping & Delivery Policy | GOODYGUYS',
    canonical: 'https://goodyguys.vercel.app/shipping-policy'
  });
});

// ============================================================================
// FRONTEND STORE ROUTES
// ============================================================================

// 1. Home Page
app.get('/', (req, res) => {
  const products = getProducts();
  const suggestions = getSuggestions();
  res.render('index', {
    title: 'GOODYGUYS — Crafted for the Creators | Custom Streetwear & Precision Laser Studio',
    products,
    allProducts: products,
    suggestionsCount: suggestions.length
  });
});

// 2. Products Catalog & Search
app.get('/products', (req, res) => {
  const products = getProducts();
  const category = req.query.category;
  const search = req.query.search?.toLowerCase()?.trim();
  let filtered = products;

  if (category && category !== 'all') {
    filtered = filtered.filter(p => p.category === category);
  }
  if (search) {
    filtered = filtered.filter(p =>
      p.name.toLowerCase().includes(search) ||
      p.description.toLowerCase().includes(search) ||
      p.category.toLowerCase().includes(search)
    );
  }

  const categories = [...new Set(products.map(p => p.category))];
  const pageTitle = search
    ? `Results for "${req.query.search}" | GOODYGUYS`
    : category && category !== 'all'
    ? `${category.replace('-', ' ').toUpperCase()} | GOODYGUYS Catalog`
    : 'The Drop — Studio Catalog | GOODYGUYS';

  res.render('products', {
    title: pageTitle,
    products: filtered,
    allProducts: products,
    categories,
    currentCategory: category || 'all',
    search: req.query.search || ''
  });
});

// 3. Product Customizer Page
app.get('/products/:id', async (req, res) => {
  const products = getProducts();
  const product = products.find(p => p.id === parseInt(req.params.id, 10));
  if (!product) return res.redirect('/products');
  const related = products.filter(p => p.id !== product.id).slice(0, 3);
  let prefillSpecs = null;
  if (req.query.designId) {
    const vd = await getVectorDesign(String(req.query.designId));
    if (vd && vd.specs) prefillSpecs = vd.specs;
  }
  res.render('product-detail', {
    title: `Customize ${product.name} | GOODYGUYS Studio`,
    product,
    related,
    prefillSpecs
  });
});

// 4. Add to Cart with Multer File Upload Support
const uploadLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, max: 30, message: 'Too many uploads. Please wait a few minutes.' });
app.post('/cart/add', uploadLimiter, upload.fields([
  { name: 'customImage', maxCount: 1 },
  { name: 'customImageFront', maxCount: 1 },
  { name: 'customImageBack', maxCount: 1 },
  { name: 'customImageSide1', maxCount: 1 },
  { name: 'customImageSide2', maxCount: 1 },
  { name: 'customImageSide3', maxCount: 1 }
]), (req, res) => {
  const {
    productId,
    quantity,
    customText,
    placement,
    mugSides,
    mugUploadType,
    lampBase,
    material,
    fontStyle,
    color,
    size,
    shape,
    dxfContent,
    svgPreview,
    dxfFilename,
    keychainSpecsJson
  } = req.body || {};

  const id = parseInt(productId, 10);
  const products = getProducts();
  const product = products.find(p => p.id === id);
  if (!product) return res.redirect('/products');

  // Server-authoritative quantity validation (CWE-20: strictly integer 1 to 99)
  const rawQtyNum = quantity === undefined || quantity === '' ? 1 : Number(quantity);
  if (!Number.isInteger(rawQtyNum) || rawQtyNum < 1 || rawQtyNum > 99) {
    return res.status(400).send('Invalid quantity. Must be a whole number between 1 and 99.');
  }
  const qty = rawQtyNum;

  // Validate uploaded file magic bytes (reject spoofed non-images)
  if (req.files) {
    const allUploaded = Object.values(req.files).flat();
    for (const f of allUploaded) {
      if (!isValidImageMagicBytes(f.path)) {
        for (const rm of allUploaded) { try { fs.unlinkSync(rm.path); } catch (_) {} }
        return res.status(400).send('Invalid image file content. Only real JPG, PNG, WEBP, and GIF images are allowed.');
      }
    }
  }

  // Server-authoritative unit price calculation (CWE-602)
  let unitPrice = product.price;
  if (product.customizerType === 'tshirt') {
    if (placement && placement.includes('Both')) {
      unitPrice = 400;
    } else {
      unitPrice = 300;
    }
  } else if (product.customizerType === 'mug') {
    if (mugSides && mugSides.includes('3 Sides')) unitPrice = 200;
    else if (mugSides && mugSides.includes('2 Sides')) unitPrice = 175;
    else unitPrice = 150;
  } else if (product.customizerType === 'engraved-lamp' || product.customizerType === 'name-lamp') {
    if (lampBase && lampBase.includes('RGB')) unitPrice = 350;
    else unitPrice = 300;
  } else if (product.customizerType === 'desk-plaque') {
    const cleanSize = (size || '').toLowerCase();
    const widthNum = parseFloat(req.body?.customWidth) || 0;
    const heightNum = parseFloat(req.body?.customHeight) || 0;

    if (widthNum > 0 && heightNum > 0) {
      if (widthNum <= 15 && heightNum <= 15) {
        unitPrice = 250;
      } else if (widthNum > 60 || heightNum > 60) {
        unitPrice = 700;
      } else {
        unitPrice = 400;
      }
    } else if (cleanSize.includes('250') || cleanSize.includes('compact') || cleanSize.includes('< 15') || cleanSize.includes('15cm')) {
      unitPrice = 250;
    } else if (cleanSize.includes('700') || cleanSize.includes('grand') || cleanSize.includes('> 2ft') || cleanSize.includes('large')) {
      unitPrice = 700;
    } else {
      unitPrice = 400; // Standard medium default
    }
  }

  // Handle uploaded images safely
  let customImageName = '';
  let customImagePath = '';
  let customImagesList = [];

  if (req.files) {
    if (req.files.customImage && req.files.customImage[0]) {
      customImageName = req.files.customImage[0].originalname;
      customImagePath = '/uploads/' + req.files.customImage[0].filename;
      customImagesList.push({ label: 'Main Artwork', name: customImageName, path: customImagePath });
    }
    if (req.files.customImageFront && req.files.customImageFront[0]) {
      const fn = req.files.customImageFront[0].filename;
      customImageName = req.files.customImageFront[0].originalname;
      customImagePath = '/uploads/' + fn;
      customImagesList.push({ label: 'Front Print', name: req.files.customImageFront[0].originalname, path: '/uploads/' + fn });
    }
    if (req.files.customImageBack && req.files.customImageBack[0]) {
      const fn = req.files.customImageBack[0].filename;
      if (!customImagePath) customImagePath = '/uploads/' + fn;
      customImagesList.push({ label: 'Back Print', name: req.files.customImageBack[0].originalname, path: '/uploads/' + fn });
    }
    if (req.files.customImageSide1 && req.files.customImageSide1[0]) {
      const fn = req.files.customImageSide1[0].filename;
      if (!customImagePath) customImagePath = '/uploads/' + fn;
      customImagesList.push({ label: 'Side 1 (Left)', name: req.files.customImageSide1[0].originalname, path: '/uploads/' + fn });
    }
    if (req.files.customImageSide2 && req.files.customImageSide2[0]) {
      const fn = req.files.customImageSide2[0].filename;
      customImagesList.push({ label: 'Side 2 (Center)', name: req.files.customImageSide2[0].originalname, path: '/uploads/' + fn });
    }
    if (req.files.customImageSide3 && req.files.customImageSide3[0]) {
      const fn = req.files.customImageSide3[0].filename;
      customImagesList.push({ label: 'Side 3 (Right)', name: req.files.customImageSide3[0].originalname, path: '/uploads/' + fn });
    }
  }

  // If custom dimensions provided, format size string for order receipt
  let formattedSize = size || '';
  if (req.body?.customWidth && req.body?.customHeight) {
    formattedSize = `${formattedSize ? formattedSize + ' ' : ''}[Dimensions: ${req.body.customWidth}cm × ${req.body.customHeight}cm]`;
  }

  let designId = '';
  let keychainSpecs = null;
  let cleanDxfFilename = '';
  if (dxfContent && typeof dxfContent === 'string' && dxfContent.length > 20 && dxfContent.length < 2 * 1024 * 1024) {
    designId = 'dsn_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    cleanDxfFilename = (dxfFilename || 'custom_keychain.dxf').replace(/[^a-zA-Z0-9_.-]/g, '_');
    try {
      keychainSpecs = keychainSpecsJson ? JSON.parse(keychainSpecsJson) : null;
    } catch (_) {
      keychainSpecs = null;
    }
    saveVectorDesign({
      id: designId,
      productId: id,
      productName: product.name,
      filename: cleanDxfFilename,
      dxfContent,
      svgPreview: sanitizeSvg(svgPreview),
      specs: keychainSpecs,
      createdAt: new Date().toISOString()
    }).catch(e => console.warn('[saveVectorDesign error]:', e.message));
  }

  const cartItem = {
    id: 'item_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    productId: id,
    productName: product.name,
    unitPrice,
    quantity: qty,
    customText: (customText || '').trim(),
    placement: placement || '',
    mugSides: mugSides || '',
    mugUploadType: mugUploadType || '',
    lampBase: lampBase || '',
    material: material || '',
    fontStyle: fontStyle || '',
    color: color || '',
    size: formattedSize,
    shape: shape || '',
    designId,
    dxfFilename: cleanDxfFilename,
    keychainSpecs,
    customImageName,
    customImagePath,
    customImagesList,
    addedAt: new Date().toISOString()
  };

  // Zero-Loss Authentication Gate:
  // If the visitor is not logged in, preserve the custom design, text, and uploaded artwork in session.
  // Then guide them to sign in or create an account so it is bound to their email profile.
  if (!req.session.customer) {
    req.session.pendingCartItem = cartItem;
    req.session.authNotice = '⚡ We have preserved your custom design! Please sign in or create an account to link it to your profile and add it to your bag.';
    return res.redirect('/login?redirect=cart&reason=customizer');
  }

  // If customer is already logged in:
  req.session.cart.push(cartItem);
  saveCustomerDesign(req.session.customer.email, cartItem).catch(err => {
    console.warn('[saveCustomerDesign error]:', err.message);
  });
  res.redirect('/cart');
});

// 5. Update Cart Quantity
app.post('/cart/update', (req, res) => {
  const { index, quantity } = req.body || {};
  const idx = parseInt(index, 10);
  if (req.session.cart && req.session.cart[idx]) {
    const rawQty = Number(quantity);
    if (!Number.isInteger(rawQty) || rawQty < 0 || rawQty > 99) {
      return res.redirect('/cart');
    }
    if (rawQty === 0) {
      req.session.cart.splice(idx, 1);
    } else {
      req.session.cart[idx].quantity = rawQty;
    }
  }
  res.redirect('/cart');
});

// 6. Remove From Cart
app.post('/cart/remove', (req, res) => {
  const { index } = req.body || {};
  const idx = parseInt(index, 10);
  if (req.session.cart && req.session.cart[idx] !== undefined) {
    req.session.cart.splice(idx, 1);
  }
  res.redirect('/cart');
});

// 7. Cart Page
app.get('/cart', (req, res) => {
  const products = getProducts();
  const cartItems = (req.session.cart || []).map(item => {
    const product = products.find(p => p.id === item.productId);
    return {
      ...item,
      product: product || { name: 'Custom Item', price: item.unitPrice, image: '/images/tshirt.svg', category: 'custom' },
      unitPrice: item.unitPrice || product?.price || 100
    };
  });
  const subtotal = cartItems.reduce((sum, item) => sum + (item.unitPrice * item.quantity), 0);
  res.render('cart', {
    title: 'Your Bag | GOODYGUYS Custom Studio',
    cartItems,
    subtotal
  });
});

// 8. Checkout Page
app.get('/checkout', (req, res) => {
  if (!req.session.cart || req.session.cart.length === 0) return res.redirect('/cart');
  const products = getProducts();
  const cartItems = req.session.cart.map(item => {
    const product = products.find(p => p.id === item.productId);
    return {
      ...item,
      product: product || { name: 'Custom Item', price: item.unitPrice, image: '/images/tshirt.svg' },
      unitPrice: item.unitPrice || product?.price || 100
    };
  });
  const subtotal = cartItems.reduce((sum, item) => sum + (item.unitPrice * item.quantity), 0);
  const estimatedWeightGrams = shipping.estimateCartWeightGrams(cartItems, products);
  const defaultPin = '600064';
  const defaultQuote = shipping.calculateIndiaPostShipping(defaultPin, estimatedWeightGrams);
  res.render('checkout', {
    title: 'Checkout & Delivery Details | GOODYGUYS',
    cartItems,
    subtotal,
    estimatedWeightGrams,
    originInfo: shipping.ORIGIN,
    defaultQuote,
    error: req.query.error || null,
    upiId: process.env.STORE_UPI_ID || 'bbsanjay6@okaxis'
  });
});

// 8b. Live India Post / Speed Post Tariff Calculator API
app.get('/api/shipping/india-post', (req, res) => {
  const pincode = String(req.query.pincode || '').trim();
  const weightGrams = parseInt(req.query.weightGrams, 10) || 250;
  const method = String(req.query.method || 'india_post').trim();
  const quote = shipping.calculateShippingOption(method, pincode, weightGrams, {
    otp: req.query.otp === 'true' || req.query.otp === '1',
    registration: req.query.reg === 'true' || req.query.reg === '1'
  });
  res.status(quote.valid ? 200 : 400).json(quote);
});

// 9. Place Order with Server-Side Validation (CWE-20) & Cloud Firestore Persistence
const checkoutLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, max: 12, message: 'Too many checkout attempts. Please wait a few minutes.' });
app.post('/checkout', checkoutLimiter, upload.single('paymentProof'), async (req, res) => {
  const cart = req.session.cart || [];
  if (cart.length === 0) {
    return res.redirect('/cart');
  }

  const { name, email, phone, address, city, pincode, specialNotes, paymentMethod, upiTransactionId, couponCode, deliveryMethod, speedPostOtp, speedPostReg } = req.body || {};

  // Server-side field sanitization and validation
  const cleanName = (name || '').trim();
  const cleanEmail = (email || '').trim();
  const cleanPhone = (phone || '').trim();
  const cleanAddress = (address || '').trim();
  const cleanCity = (city || '').trim();
  const cleanPincode = (pincode || '').trim();
  const cleanUpiId = (upiTransactionId || '').trim();
  const cleanCoupon = (couponCode || '').trim().toUpperCase();
  const allowedMethods = new Set(['india_post', 'speed_post', 'speed_post_24', 'speed_post_48', 'porter']);
  const cleanDeliveryMethod = allowedMethods.has(deliveryMethod) ? deliveryMethod : 'india_post';
  const wantsOtp = speedPostOtp === 'on' || speedPostOtp === 'true' || speedPostOtp === '1';
  const wantsReg = speedPostReg === 'on' || speedPostReg === 'true' || speedPostReg === '1';
  const isUpi = paymentMethod && paymentMethod.includes('UPI');

  if (!cleanName || cleanName.length < 2 || cleanName.length > 100) {
    return res.redirect('/checkout?error=' + encodeURIComponent('Please enter your full name (at least 2 characters).'));
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!cleanEmail || !emailRegex.test(cleanEmail)) {
    return res.redirect('/checkout?error=' + encodeURIComponent('Please provide a valid email address.'));
  }

  const phoneDigits = cleanPhone.replace(/\D/g, '');
  if (!cleanPhone || phoneDigits.length < 10 || phoneDigits.length > 15) {
    return res.redirect('/checkout?error=' + encodeURIComponent('Please provide a valid 10-digit WhatsApp/phone number.'));
  }

  if (!cleanAddress || cleanAddress.length < 5) {
    return res.redirect('/checkout?error=' + encodeURIComponent('Please enter your complete delivery address (at least 5 characters).'));
  }

  if (!cleanCity || cleanCity.length < 2) {
    return res.redirect('/checkout?error=' + encodeURIComponent('Please enter your delivery city/town.'));
  }

  if (!shipping.isValidIndianPincode(cleanPincode)) {
    return res.redirect('/checkout?error=' + encodeURIComponent('Please enter a valid 6-digit Indian PIN code (starting with 1–8).'));
  }

  if (req.file && !isValidImageMagicBytes(req.file.path)) {
    try { fs.unlinkSync(req.file.path); } catch (_) {}
    return res.redirect('/checkout?error=' + encodeURIComponent('Invalid payment screenshot file. Please upload a valid JPG, PNG, WEBP, or GIF image.'));
  }

  if (isUpi) {
    if (!/^\d{12}$/.test(cleanUpiId)) {
      return res.redirect('/checkout?error=' + encodeURIComponent('Please enter a valid 12-digit numeric UPI Transaction / UTR ID.'));
    }
    if (await isUtrAlreadyUsed(cleanUpiId)) {
      return res.redirect('/checkout?error=' + encodeURIComponent('This 12-digit UPI UTR ID has already been used on another order. Please check your payment receipt.'));
    }
  }

  const products = getProducts();
  const items = cart.map(item => {
    const product = products.find(p => p.id === item.productId);
    return {
      ...item,
      productName: product ? product.name : 'Custom Item',
      unitPrice: item.unitPrice || product?.price || 100
    };
  });

  const subtotal = items.reduce((sum, item) => sum + (item.unitPrice * item.quantity), 0);
  const estimatedWeightGrams = shipping.estimateCartWeightGrams(items, products);
  const indiaPostQuote = shipping.calculateIndiaPostShipping(cleanPincode, estimatedWeightGrams);
  const selectedQuote = cleanDeliveryMethod === 'porter'
    ? indiaPostQuote
    : shipping.calculateShippingOption(cleanDeliveryMethod, cleanPincode, estimatedWeightGrams, {
        otp: wantsOtp,
        registration: wantsReg
      });

  if (cleanDeliveryMethod !== 'porter' && !selectedQuote.valid) {
    return res.redirect('/checkout?error=' + encodeURIComponent(selectedQuote.error || 'Selected delivery option is unavailable for this PIN code/weight.'));
  }

  let shippingBase = 0;
  let shippingGst = 0;
  let shippingTotal = 0;
  let discount = 0;
  let deliveryPaid = false;
  let deliveryPaymentStatus = '';
  let deliveryMethodLabel = 'India Post Parcel (Retail)';
  let deliveryEstimatedTime = '4–7+ working days from dispatch';

  if (cleanDeliveryMethod === 'porter') {
    shippingBase = 0;
    shippingGst = 0;
    shippingTotal = 0;
    deliveryPaid = false;
    deliveryPaymentStatus = 'Pending (Pay Later — Porter)';
    deliveryMethodLabel = 'Porter (Arrange & Pay Later)';
    deliveryEstimatedTime = 'Same-day / timing confirmed with seller';
  } else {
    shippingBase = selectedQuote.baseRate + (selectedQuote.addOnTotal || 0);
    shippingGst = selectedQuote.gst;
    shippingTotal = selectedQuote.totalFee;
    deliveryMethodLabel = selectedQuote.methodLabel;
    deliveryEstimatedTime = selectedQuote.estimatedDelivery;
    deliveryPaid = false;
    deliveryPaymentStatus = isUpi ? 'Pending Verification (Included in Order UPI)' : 'COD (Pay on Delivery)';
  }

  const total = Math.round((subtotal + shippingTotal) * 100) / 100;

  const order = {
    id: 'GG' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase(),
    items,
    customerId: req.session.customer ? req.session.customer.id : null,
    customer: {
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      address: cleanAddress,
      city: cleanCity,
      pincode: cleanPincode,
      specialNotes: (specialNotes || '').trim()
    },
    deliveryMethod: cleanDeliveryMethod,
    deliveryMethodLabel,
    deliveryEstimatedTime,
    deliveryOrigin: `${shipping.ORIGIN.area}, ${shipping.ORIGIN.city} - ${shipping.ORIGIN.pincode}`,
    deliveryWeightGrams: estimatedWeightGrams,
    deliveryZone: selectedQuote.zoneLabel,
    deliveryWeightSlab: selectedQuote.slabLabel,
    deliveryBaseRate: shippingBase,
    deliveryGst: shippingGst,
    deliveryFee: shippingTotal,
    deliveryPaid,
    deliveryPaymentStatus,
    deliveryUpiTransactionId: '',
    indiaPostEstimate: indiaPostQuote,
    paymentMethod: paymentMethod || 'COD',
    upiTransactionId: cleanUpiId,
    paymentStatus: isUpi ? 'Pending Verification' : 'COD (Pay on Delivery)',
    paymentProofFile: req.file ? '/uploads/' + req.file.filename : null,
    couponCode: null,
    discount,
    subtotal,
    shipping: shippingTotal,
    total,
    status: isUpi ? 'Payment Verification Needed' : 'Confirmed',
    date: new Date().toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }),
    createdAt: new Date().toISOString()
  };

  // Resilient persistence (Local/Tmp + Cloud Firestore)
  const allOrders = getOrders();
  allOrders.push(order);
  saveOrders(allOrders);

  try {
    await fb.saveOrderToFirebase(order);
  } catch (fbErr) {
    console.warn('[Firebase] Warning saving order:', fbErr.message);
  }

  // Persist customized artwork under the customer profile for lifetime access & 1-click reordering
  if (cleanEmail) {
    for (const itm of items) {
      saveCustomerDesign(cleanEmail, itm).catch(e => console.warn(e.message));
    }
  }

  // Trigger automated order confirmation & workshop alert emails
  mailer.sendOrderConfirmationEmails(order).catch(mailErr => {
    console.warn('[Mailer Notice]:', mailErr.message);
  });

  if (!req.session.orders) req.session.orders = [];
  req.session.orders.push(order);
  req.session.cart = [];
  req.session.lastOrder = order;

  res.redirect('/order-success');
});

// 10. Order Success Page
app.get('/order-success', (req, res) => {
  const order = req.session.lastOrder;
  if (!order) return res.redirect('/');
  res.render('order-success', {
    title: 'Order Confirmed! | GOODYGUYS Workshop',
    order
  });
});

// 10b. Printable Retail Order Bill & Sales Receipt (Non-GST Supply)
app.get('/orders/:id/receipt', async (req, res) => {
  const orderId = req.params.id;
  let order = null;

  // 1. Session lastOrder check
  if (req.session.lastOrder && req.session.lastOrder.id === orderId) {
    order = req.session.lastOrder;
  }

  // 2. Local memory / file check
  if (!order) {
    const orders = getOrders();
    order = orders.find(o => o.id === orderId);
  }

  // 3. Cloud Firestore lookup if available
  if (!order && fb.isFirebaseEnabled()) {
    try {
      const cloudOrders = await fb.getOrdersFromFirebase();
      if (cloudOrders) {
        order = cloudOrders.find(o => o.id === orderId);
      }
    } catch (e) {
      console.warn('[Receipt Cloud Lookup Error]:', e.message);
    }
  }

  if (!order) {
    return res.redirect('/account');
  }

  // IDOR Protection: Only Admin, matching session guest order, or owning logged-in customer may view receipt
  const isOwnerGuest = req.session.lastOrder && req.session.lastOrder.id === orderId;
  const isOwnerCustomer = req.session.customer && order.customer && order.customer.email &&
    order.customer.email.toLowerCase() === req.session.customer.email.toLowerCase();
  if (!req.session.isAdmin && !isOwnerGuest && !isOwnerCustomer) {
    return res.status(403).send('Access denied: you do not have permission to view this receipt.');
  }

  res.render('receipt', {
    title: `Retail Order Receipt #${order.id} | GOODYGUYS`,
    order
  });
});

// 11. Suggestions Board Page
app.get('/suggest', async (req, res) => {
  let suggestions = getSuggestions();
  if (fb.isFirebaseEnabled()) {
    try {
      const cloudSuggestions = await fb.getSuggestionsFromFirebase();
      if (cloudSuggestions && cloudSuggestions.length > 0) {
        suggestions = cloudSuggestions;
        memorySuggestions = suggestions;
      }
    } catch (fbErr) {
      console.warn('[Suggest] Firebase fetch fallback:', fbErr.message);
    }
  }
  const successMessage = req.query.submitted ? 'Your suggestion has been submitted! Our workshop team will review it.' : '';
  res.render('suggest', {
    title: 'Co-Create & Suggest Ideas | GOODYGUYS Community',
    suggestions,
    successMessage
  });
});

// 12. Submit New Suggestion
const suggestLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 6, message: 'Too many idea submissions. Please wait a bit before submitting another.' });
app.post('/suggest', suggestLimiter, async (req, res) => {
  const { title, category, description, name, contact } = req.body || {};
  if (title && description && name) {
    const suggestions = getSuggestions();
    const newSuggestion = {
      id: Date.now(),
      title: title.trim(),
      category: category || 'other',
      description: description.trim(),
      name: name.trim(),
      contact: contact?.trim() || '',
      upvotes: 1,
      date: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
      status: 'Community Idea 💡'
    };
    suggestions.push(newSuggestion);
    saveSuggestions(suggestions);
    await fb.saveSuggestionToFirebase(newSuggestion);
  }
  res.redirect('/suggest?submitted=1');
});

// 13. Upvote Suggestion
app.post('/suggest/upvote', async (req, res) => {
  const { id } = req.body || {};
  const suggestions = getSuggestions();
  const target = suggestions.find(s => s.id === parseInt(id, 10));
  if (target) {
    target.upvotes = (target.upvotes || 0) + 1;
    saveSuggestions(suggestions);
  }
  await fb.upvoteSuggestionInFirebase(id);
  res.redirect('/suggest');
});

// ============================================================================
// CUSTOMER AUTHENTICATION & ACCOUNT PORTAL
// ============================================================================

// 1. Customer Sign In Page
app.get('/login', (req, res) => {
  if (req.session.customer) {
    return res.redirect('/account');
  }
  const notice = req.session.authNotice || null;
  delete req.session.authNotice;

  res.render('customer-auth', {
    title: 'Customer Sign In | GOODYGUYS Studio',
    mode: 'login',
    redirect: req.query.redirect || 'account',
    reason: req.query.reason || null,
    error: req.query.error || null,
    success: req.query.success || null,
    notice,
    pendingCartItem: req.session.pendingCartItem || null
  });
});

// 2. Customer Sign Up Page
app.get('/signup', (req, res) => {
  if (req.session.customer) {
    return res.redirect('/account');
  }
  const notice = req.session.authNotice || null;
  delete req.session.authNotice;

  res.render('customer-auth', {
    title: 'Create Creator Account | GOODYGUYS Studio',
    mode: 'signup',
    redirect: req.query.redirect || 'account',
    reason: req.query.reason || null,
    error: req.query.error || null,
    success: req.query.success || null,
    notice,
    pendingCartItem: req.session.pendingCartItem || null
  });
});

// 3. Process Customer Sign In
const authLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, max: 12, message: 'Too many login/signup attempts. Please wait 10 minutes.' });
app.post('/login', authLimiter, async (req, res) => {
  const { email, password, redirect } = req.body || {};
  const cleanEmail = (email || '').toLowerCase().trim();
  const cleanPassword = password || '';
  const targetRedirect = redirect || 'account';

  if (!cleanEmail || !cleanPassword) {
    return res.redirect(`/login?error=${encodeURIComponent('Please enter your email and password.')}&redirect=${encodeURIComponent(targetRedirect)}`);
  }

  try {
    const customer = await findCustomerByEmail(cleanEmail);
    if (!customer || !verifyPassword(cleanPassword, customer.salt, customer.passwordHash, customer.hashVersion)) {
      return res.redirect(`/login?error=${encodeURIComponent('Incorrect email or password. Please try again.')}&redirect=${encodeURIComponent(targetRedirect)}`);
    }

    // Transparently upgrade legacy 10k-iteration hashes to 600,000-iteration PBKDF2-SHA256
    if (customer.hashVersion !== 'pbkdf2_sha256_600k') {
      const upgraded = hashPassword(cleanPassword);
      customer.salt = upgraded.salt;
      customer.passwordHash = upgraded.hash;
      customer.hashVersion = upgraded.hashVersion;
      saveCustomer(customer).catch(() => {});
    }

    // Set authenticated customer session
    req.session.customer = {
      id: customer.id,
      name: customer.name,
      email: customer.email,
      phone: customer.phone
    };

    // Zero-Loss Restoration: If they customized a product before logging in, restore it to their cart now!
    if (req.session.pendingCartItem) {
      if (!req.session.cart) req.session.cart = [];
      req.session.cart.push(req.session.pendingCartItem);
      await saveCustomerDesign(customer.email, req.session.pendingCartItem);
      delete req.session.pendingCartItem;
      return res.redirect('/cart');
    }

    if (req.session.pendingSavedDesign) {
      await saveCustomerDesign(customer.email, req.session.pendingSavedDesign);
      delete req.session.pendingSavedDesign;
      return res.redirect('/account?tab=designs');
    }

    if (targetRedirect === 'cart') return res.redirect('/cart');
    res.redirect('/account');
  } catch (err) {
    console.warn('[Login Error]:', err.message);
    res.redirect(`/login?error=${encodeURIComponent('An unexpected error occurred during sign-in. Please try again.')}&redirect=${encodeURIComponent(targetRedirect)}`);
  }
});

// 4. Process Customer Sign Up
app.post('/signup', authLimiter, async (req, res) => {
  const { name, email, phone, password, redirect } = req.body || {};
  const cleanName = (name || '').trim();
  const cleanEmail = (email || '').toLowerCase().trim();
  const cleanPhone = (phone || '').trim();
  const cleanPassword = password || '';
  const targetRedirect = redirect || 'account';

  if (!cleanName || cleanName.length < 2) {
    return res.redirect(`/signup?error=${encodeURIComponent('Please enter your full name (at least 2 characters).')}&redirect=${encodeURIComponent(targetRedirect)}`);
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!cleanEmail || !emailRegex.test(cleanEmail)) {
    return res.redirect(`/signup?error=${encodeURIComponent('Please provide a valid email address.')}&redirect=${encodeURIComponent(targetRedirect)}`);
  }

  if (!cleanPhone || cleanPhone.replace(/\D/g, '').length < 10) {
    return res.redirect(`/signup?error=${encodeURIComponent('Please enter a valid 10-digit WhatsApp/phone number.')}&redirect=${encodeURIComponent(targetRedirect)}`);
  }

  if (!cleanPassword || cleanPassword.length < 6) {
    return res.redirect(`/signup?error=${encodeURIComponent('Password must be at least 6 characters long.')}&redirect=${encodeURIComponent(targetRedirect)}`);
  }

  try {
    const existing = await findCustomerByEmail(cleanEmail);
    if (existing) {
      return res.redirect(`/login?error=${encodeURIComponent('An account with this email already exists. Please sign in.')}&redirect=${encodeURIComponent(targetRedirect)}`);
    }

    const { salt, hash, hashVersion } = hashPassword(cleanPassword);
    const newCustomer = {
      id: 'CUST_' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase(),
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      salt,
      passwordHash: hash,
      hashVersion,
      createdAt: new Date().toISOString(),
      savedDesigns: []
    };

    await saveCustomer(newCustomer);

    // Set authenticated customer session
    req.session.customer = {
      id: newCustomer.id,
      name: newCustomer.name,
      email: newCustomer.email,
      phone: newCustomer.phone
    };

    // Zero-Loss Restoration: Transfer pending custom piece to bag & bind to new account
    if (req.session.pendingCartItem) {
      if (!req.session.cart) req.session.cart = [];
      req.session.cart.push(req.session.pendingCartItem);
      await saveCustomerDesign(newCustomer.email, req.session.pendingCartItem);
      delete req.session.pendingCartItem;
      return res.redirect('/cart');
    }

    if (req.session.pendingSavedDesign) {
      await saveCustomerDesign(newCustomer.email, req.session.pendingSavedDesign);
      delete req.session.pendingSavedDesign;
      return res.redirect('/account?tab=designs');
    }

    if (targetRedirect === 'cart') return res.redirect('/cart');
    res.redirect('/account');
  } catch (err) {
    console.warn('[Signup Error]:', err.message);
    res.redirect(`/signup?error=${encodeURIComponent('An error occurred while creating your account. Please try again.')}&redirect=${encodeURIComponent(targetRedirect)}`);
  }
});

// 5. Customer Sign Out
app.get('/logout', (req, res) => {
  req.session = null;
  res.redirect('/');
});

// 6. Customer Account Portal (Order Tracking, Purchase History, Saved Artwork)
app.get('/account', async (req, res) => {
  if (!req.session.customer) {
    return res.redirect('/login?redirect=account');
  }

  try {
    const customer = await findCustomerByEmail(req.session.customer.email);
    const orders = await getCustomerOrders(req.session.customer.email);
    const savedDesigns = (customer && Array.isArray(customer.savedDesigns)) ? customer.savedDesigns : [];

    res.render('account', {
      title: 'My Account & Saved Drops | GOODYGUYS',
      customer: customer || req.session.customer,
      orders: orders || [],
      savedDesigns,
      storeUpiId: process.env.STORE_UPI_ID || 'bbsanjay6@okaxis'
    });
  } catch (err) {
    console.warn('[Account Route Error]:', err.message);
    res.render('account', {
      title: 'My Account | GOODYGUYS',
      customer: req.session.customer,
      orders: [],
      savedDesigns: [],
      storeUpiId: process.env.STORE_UPI_ID || 'bbsanjay6@okaxis'
    });
  }
});

// 6b. Switch Porter Order to India Post & Pay Delivery Fee Later via UPI
app.post('/account/orders/:id/pay-delivery', async (req, res) => {
  if (!req.session.customer) return res.redirect('/login?redirect=account');
  const orderId = String(req.params.id || '').trim();
  const cleanUtr = String(req.body?.deliveryUpiTransactionId || '').trim();
  if (!/^\d{12}$/.test(cleanUtr)) {
    return res.redirect('/account?error=' + encodeURIComponent('Please enter a valid 12-digit numeric UPI UTR ID for the India Post delivery charge.'));
  }
  if (await isUtrAlreadyUsed(cleanUtr)) {
    return res.redirect('/account?error=' + encodeURIComponent('This 12-digit UPI UTR ID has already been used on another order.'));
  }

  const allOrders = getOrders();
  const order = allOrders.find(o => o.id === orderId && o.customer && o.customer.email && o.customer.email.toLowerCase() === req.session.customer.email.toLowerCase());
  if (order) {
    const products = getProducts();
    const weight = order.deliveryWeightGrams || shipping.estimateCartWeightGrams(order.items || [], products);
    const quote = shipping.calculateIndiaPostShipping(order.customer.pincode || '600064', weight);
    const fee = quote.valid ? quote.totalFee : (order.indiaPostEstimate?.totalFee || 33.04);

    order.deliveryMethod = 'india_post';
    order.deliveryMethodLabel = 'India Post Parcel (Retail) — Switched Later';
    order.deliveryZone = quote.valid ? quote.zoneLabel : (order.deliveryZone || '');
    order.deliveryWeightSlab = quote.valid ? quote.slabLabel : (order.deliveryWeightSlab || 'Up to 500 g');
    order.deliveryBaseRate = quote.valid ? quote.baseRate : 0;
    order.deliveryGst = quote.valid ? quote.gst : 0;
    order.deliveryFee = fee;
    order.shipping = fee;
    order.total = Math.round(((order.subtotal || 0) + fee) * 100) / 100;
    order.deliveryUpiTransactionId = cleanUtr;
    order.deliveryPaid = false;
    order.deliveryPaymentStatus = 'Pending Verification (India Post Paid Later)';
    saveOrders(allOrders);

    await fb.updateOrderFieldsInFirebase(orderId, {
      deliveryMethod: order.deliveryMethod,
      deliveryMethodLabel: order.deliveryMethodLabel,
      deliveryZone: order.deliveryZone,
      deliveryWeightSlab: order.deliveryWeightSlab,
      deliveryBaseRate: order.deliveryBaseRate,
      deliveryGst: order.deliveryGst,
      deliveryFee: order.deliveryFee,
      shipping: order.shipping,
      total: order.total,
      deliveryUpiTransactionId: order.deliveryUpiTransactionId,
      deliveryPaid: false,
      deliveryPaymentStatus: order.deliveryPaymentStatus
    });
  }
  res.redirect('/account');
});

// 7. Instant Reorder Saved Design into Bag
app.post('/account/reorder', async (req, res) => {
  if (!req.session.customer) {
    return res.redirect('/login');
  }

  const { designIndex } = req.body || {};
  const idx = parseInt(designIndex, 10);

  try {
    const customer = await findCustomerByEmail(req.session.customer.email);
    if (customer && Array.isArray(customer.savedDesigns) && customer.savedDesigns[idx]) {
      const design = customer.savedDesigns[idx];
      const reorderItem = {
        id: 'item_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
        productId: design.productId,
        productName: design.productName || '',
        unitPrice: design.unitPrice || 100,
        quantity: 1,
        customText: design.customText || '',
        placement: design.placement || '',
        mugSides: design.mugSides || '',
        lampBase: design.lampBase || '',
        material: design.material || '',
        fontStyle: design.fontStyle || '',
        color: design.color || '',
        size: design.size || '',
        shape: design.shape || '',
        designId: design.designId || '',
        dxfFilename: design.dxfFilename || '',
        keychainSpecs: design.keychainSpecs || null,
        customImageName: design.customImageName || '',
        customImagePath: design.customImagePath || '',
        addedAt: new Date().toISOString()
      };

      if (!req.session.cart) req.session.cart = [];
      req.session.cart.push(reorderItem);
    }
  } catch (err) {
    console.warn('[Reorder Error]:', err.message);
  }

  res.redirect('/cart');
});

// 7b. Save Custom Keychain Design Directly to Customer Account (Without Leaving Product Page)
const saveDesignLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, max: 20, message: 'Too many design saves. Please wait a few minutes.' });
app.post('/account/save-design', saveDesignLimiter, async (req, res) => {
  const {
    productId,
    customText,
    fontStyle,
    shape,
    size,
    dxfContent,
    svgPreview,
    dxfFilename,
    keychainSpecsJson
  } = req.body || {};

  const id = parseInt(productId, 10);
  const products = getProducts();
  const product = products.find(p => p.id === id);
  if (!product) return res.status(404).json({ ok: false, error: 'Product not found' });

  if (!dxfContent || typeof dxfContent !== 'string' || dxfContent.length < 20 || dxfContent.length > 2 * 1024 * 1024) {
    return res.status(400).json({ ok: false, error: 'Design vector data is missing or invalid.' });
  }

  const designId = 'dsn_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const cleanDxfFilename = (dxfFilename || 'custom_keychain.dxf').replace(/[^a-zA-Z0-9_.-]/g, '_');
  let keychainSpecs = null;
  try {
    keychainSpecs = keychainSpecsJson ? JSON.parse(keychainSpecsJson) : null;
  } catch (_) {
    keychainSpecs = null;
  }

  await saveVectorDesign({
    id: designId,
    productId: id,
    productName: product.name,
    filename: cleanDxfFilename,
    dxfContent,
    svgPreview: sanitizeSvg(svgPreview),
    specs: keychainSpecs,
    createdAt: new Date().toISOString()
  });

  const designItem = {
    id: 'saved_' + Date.now().toString(36),
    productId: id,
    productName: product.name,
    unitPrice: product.price,
    quantity: 1,
    customText: (customText || '').trim(),
    fontStyle: fontStyle || '',
    size: size || '',
    shape: shape || '',
    designId,
    dxfFilename: cleanDxfFilename,
    keychainSpecs,
    addedAt: new Date().toISOString()
  };

  if (!req.session.customer) {
    req.session.pendingSavedDesign = designItem;
    req.session.authNotice = '🎨 Your custom keychain design is preserved! Sign in or create an account to save it to your profile.';
    return res.json({ ok: false, requiresAuth: true, redirectUrl: '/login?redirect=account&reason=save-design' });
  }

  await saveCustomerDesign(req.session.customer.email, designItem);
  return res.json({ ok: true, designId, message: 'Saved to your account!' });
});

// 7c. Serve Vector SVG Preview Thumbnail Safely (Sandboxed)
app.get('/designs/:designId/preview.svg', async (req, res) => {
  const design = await getVectorDesign(String(req.params.designId || '').replace(/[^a-zA-Z0-9_-]/g, ''));
  if (!design || !design.svgPreview) return res.status(404).send('Not found');
  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'");
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.send(sanitizeSvg(design.svgPreview));
});

// 8. Download Customer Data Archive (ClassifiedLearn Checklist Item #5)
app.get('/account/export-data', async (req, res) => {
  if (!req.session.customer) {
    return res.redirect('/login?redirect=account');
  }
  try {
    const customer = await findCustomerByEmail(req.session.customer.email);
    const orders = await getCustomerOrders(req.session.customer.email);

    const exportPayload = {
      exportDate: new Date().toISOString(),
      studio: 'GOODYGUYS Custom Apparel & Laser Studio',
      customerProfile: {
        id: customer?.id || req.session.customer.id,
        name: customer?.name || req.session.customer.name,
        email: customer?.email || req.session.customer.email,
        phone: customer?.phone || req.session.customer.phone,
        createdAt: customer?.createdAt || null
      },
      savedDesignsCount: customer?.savedDesigns?.length || 0,
      savedDesigns: customer?.savedDesigns || [],
      totalOrdersCount: orders.length,
      orders: orders
    };

    res.setHeader('Content-Disposition', `attachment; filename="goodyguys_data_export_${Date.now()}.json"`);
    res.setHeader('Content-Type', 'application/json');
    res.send(JSON.stringify(exportPayload, null, 2));
  } catch (err) {
    console.warn('[Data Export Error]:', err.message);
    res.redirect('/account?error=Failed+to+export+data');
  }
});

// 9. Delete Customer Account & Data (ClassifiedLearn Checklist Item #6)
app.post('/account/delete', async (req, res) => {
  if (!req.session.customer) {
    return res.redirect('/login');
  }
  const email = req.session.customer.email;
  try {
    await deleteCustomer(email);
    delete req.session.customer;
    res.redirect('/?notice=' + encodeURIComponent('Your GOODYGUYS creator account and associated data have been permanently erased.'));
  } catch (err) {
    console.warn('[Account Deletion Error]:', err.message);
    res.redirect('/account?error=Failed+to+delete+account');
  }
});

// ============================================================================
// ADMIN WORKSHOP PORTAL (CWE-307 & CWE-384 Mitigation)
// ============================================================================
const loginAttempts = new Map();

const requireAdmin = (req, res, next) => {
  if (!req.session.isAdmin) {
    return res.redirect('/admin/login');
  }
  // 2-hour sliding window expiration
  if (req.session.adminExpiresAt && Date.now() > req.session.adminExpiresAt) {
    req.session.isAdmin = false;
    delete req.session.adminExpiresAt;
    return res.redirect('/admin/login?error=Session+expired.+Please+log+in+again.');
  }
  req.session.adminExpiresAt = Date.now() + 2 * 60 * 60 * 1000;
  next();
};

app.get('/admin', requireAdmin, async (req, res) => {
  let orders = getOrders();
  let suggestions = getSuggestions();

  // If Firebase is connected, fetch live cloud orders and suggestions
  if (fb.isFirebaseEnabled()) {
    try {
      const cloudOrders = await fb.getOrdersFromFirebase();
      if (cloudOrders && cloudOrders.length > 0) {
        const seen = new Set();
        const merged = [];
        [...cloudOrders, ...orders].forEach(o => {
          if (o && o.id && !seen.has(o.id)) {
            seen.add(o.id);
            merged.push(o);
          }
        });
        orders = merged;
        memoryOrders = orders;
      }

      const cloudSuggestions = await fb.getSuggestionsFromFirebase();
      if (cloudSuggestions && cloudSuggestions.length > 0) {
        const seen = new Set();
        const merged = [];
        [...cloudSuggestions, ...suggestions].forEach(s => {
          if (s && s.id && !seen.has(String(s.id))) {
            seen.add(String(s.id));
            merged.push(s);
          }
        });
        suggestions = merged;
        memorySuggestions = suggestions;
      }
    } catch (fbErr) {
      console.warn('[Admin] Firebase fetch fallback:', fbErr.message);
    }
  }

  const products = getProducts();
  const activeTab = req.query.tab || 'orders';
  res.render('admin', {
    title: 'Studio Management Dashboard | GOODYGUYS',
    orders,
    products,
    suggestions,
    suggestionsCount: suggestions.length,
    activeTab,
    isFirebaseConnected: fb.isFirebaseEnabled()
  });
});

app.get('/admin/login', (req, res) => {
  if (req.session.isAdmin) return res.redirect('/admin');
  res.render('admin-login', {
    title: 'Admin Login | GOODYGUYS Studio',
    error: req.query.error || null
  });
});

app.post('/admin/login', (req, res) => {
  const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || req.connection.remoteAddress || '127.0.0.1';
  const now = Date.now();

  // Prune expired rate limit entries
  for (const [key, val] of loginAttempts.entries()) {
    if (now > val.resetAt) loginAttempts.delete(key);
  }

  const attempts = loginAttempts.get(ip) || { count: 0, resetAt: now + 10 * 60 * 1000 };

  if (now > attempts.resetAt) {
    attempts.count = 0;
    attempts.resetAt = now + 10 * 60 * 1000;
  }

  if (attempts.count >= 5) {
    const minutesLeft = Math.ceil((attempts.resetAt - now) / 60000);
    return res.render('admin-login', {
      title: 'Admin Login | GOODYGUYS Studio',
      error: `Too many failed attempts. Login locked for ${minutesLeft} minute(s) to protect the workshop.`
    });
  }

  const { password } = req.body || {};
  if (ADMIN_PASSWORD && password && password === ADMIN_PASSWORD) {
    loginAttempts.delete(ip);
    req.session.isAdmin = true;
    req.session.adminExpiresAt = Date.now() + 2 * 60 * 60 * 1000;
    res.redirect('/admin');
  } else {
    attempts.count += 1;
    loginAttempts.set(ip, attempts);
    const remaining = 5 - attempts.count;
    res.render('admin-login', {
      title: 'Admin Login | GOODYGUYS Studio',
      error: `Incorrect workshop password. ${remaining > 0 ? remaining + ' attempt(s) remaining.' : 'Account locked for 10 minutes.'}`
    });
  }
});

app.get('/admin/logout', (req, res) => {
  req.session = null;
  res.redirect('/admin/login');
});

// Update Order Status in Admin
app.post('/admin/orders/status', requireAdmin, async (req, res) => {
  const { orderId, status } = req.body || {};
  const allOrders = getOrders();
  const order = allOrders.find(o => o.id === orderId);
  if (order) {
    order.status = status;
    saveOrders(allOrders);
  }
  await fb.updateOrderStatusInFirebase(orderId, status);
  res.redirect('/admin?tab=orders');
});

// Verify Payment in Admin
app.post('/admin/orders/verify-payment', requireAdmin, async (req, res) => {
  const { orderId } = req.body || {};
  const allOrders = getOrders();
  const order = allOrders.find(o => o.id === orderId);
  if (order) {
    order.paymentStatus = 'Paid (Verified by Admin)';
    order.status = 'Printing / Laser Cutting';
    saveOrders(allOrders);
  }
  await fb.verifyPaymentInFirebase(orderId);
  res.redirect('/admin?tab=orders');
});

// Admin: Toggle Delivery Paid Status (Porter paid offline or India Post verified)
app.post('/admin/orders/toggle-delivery-paid', requireAdmin, async (req, res) => {
  const { orderId, deliveryPaid, porterFee } = req.body || {};
  const isPaid = deliveryPaid === 'true' || deliveryPaid === 'on' || deliveryPaid === true;
  const allOrders = getOrders();
  const order = allOrders.find(o => o.id === orderId);
  const fields = {
    deliveryPaid: isPaid,
    deliveryPaymentStatus: isPaid
      ? `Paid (${order?.deliveryMethod === 'porter' ? 'Porter' : 'India Post'} — Verified by Admin)`
      : `Pending (${order?.deliveryMethod === 'porter' ? 'Pay Later — Porter' : 'India Post'})`
  };
  if (porterFee !== undefined && porterFee !== '' && !isNaN(parseFloat(porterFee))) {
    const cleanFee = Math.max(0, Math.round(parseFloat(porterFee) * 100) / 100);
    fields.deliveryFee = cleanFee;
    fields.shipping = cleanFee;
    if (order) {
      fields.total = Math.round(((order.subtotal || 0) + cleanFee) * 100) / 100;
    }
  }
  if (order) {
    Object.assign(order, fields);
    saveOrders(allOrders);
  }
  await fb.updateOrderFieldsInFirebase(orderId, fields);
  res.redirect('/admin?tab=orders');
});

// Admin: Download Laser-Ready DXF (R12) for an Ordered Keychain
app.get('/admin/designs/:designId/dxf', requireAdmin, async (req, res) => {
  const design = await getVectorDesign(String(req.params.designId || '').replace(/[^a-zA-Z0-9_-]/g, ''));
  if (!design || !design.dxfContent) return res.status(404).send('DXF design not found');
  const fname = (design.filename || `${design.id}.dxf`).replace(/[^a-zA-Z0-9_.-]/g, '_');
  res.setHeader('Content-Type', 'application/dxf');
  res.setHeader('Content-Disposition', `attachment; filename="${fname}"`);
  res.send(design.dxfContent);
});

// Admin: Download Vector SVG for an Ordered Keychain
app.get('/admin/designs/:designId/svg', requireAdmin, async (req, res) => {
  const design = await getVectorDesign(String(req.params.designId || '').replace(/[^a-zA-Z0-9_-]/g, ''));
  if (!design || !design.svgPreview) return res.status(404).send('SVG design not found');
  const fname = ((design.filename || design.id).replace(/\.dxf$/i, '') + '.svg').replace(/[^a-zA-Z0-9_.-]/g, '_');
  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${fname}"`);
  res.send(design.svgPreview);
});

// Admin: Toggle Product Active/Inactive
app.post('/admin/products/toggle', requireAdmin, async (req, res) => {
  const { productId } = req.body || {};
  const allProducts = getProducts();
  const prod = allProducts.find(p => p.id === parseInt(productId, 10));
  if (prod) {
    prod.active = prod.active === false ? true : false;
    saveProducts(allProducts);
    await fb.saveSingleProductToFirebase(prod);
  }
  res.redirect('/admin?tab=products');
});

// Admin: Edit Existing Product
app.post('/admin/products/edit', requireAdmin, async (req, res) => {
  const { productId, name, price, originalPrice, weightGrams, description, badge, category } = req.body || {};
  const allProducts = getProducts();
  const prod = allProducts.find(p => p.id === parseInt(productId, 10));
  if (prod) {
    if (name) prod.name = name;
    if (price) prod.price = parseInt(price, 10);
    if (originalPrice) prod.originalPrice = parseInt(originalPrice, 10);
    if (weightGrams !== undefined && weightGrams !== '') {
      const w = parseInt(weightGrams, 10);
      if (w > 0) prod.weightGrams = w;
    }
    if (description) prod.description = description;
    if (badge !== undefined) prod.badge = badge;
    if (category) prod.category = category;
    saveProducts(allProducts);
    await fb.saveSingleProductToFirebase(prod);
  }
  res.redirect('/admin?tab=products');
});

// Admin: Add New Product
app.post('/admin/products/add', requireAdmin, async (req, res) => {
  const { name, category, price, originalPrice, weightGrams, description, badge, customizerType, image } = req.body || {};
  const allProducts = getProducts();
  const newId = allProducts.length > 0 ? Math.max(...allProducts.map(p => p.id)) + 1 : 1;
  const parsedWeight = parseInt(weightGrams, 10);
  const newProduct = {
    id: newId,
    name: name || 'New Custom Product',
    category: category || 'custom',
    customizerType: customizerType || 'image-keychain',
    weightGrams: parsedWeight > 0 ? parsedWeight : 150,
    description: description || 'Custom handcrafted merchandise by GOODYGUYS studio.',
    price: parseInt(price, 10) || 150,
    originalPrice: parseInt(originalPrice, 10) || (parseInt(price, 10) || 150) * 1.5,
    image: image || '/images/real-acrylic-cut.jpg',
    badge: badge || 'New',
    active: true,
    requiresImage: true,
    requiresText: true,
    customizable: true,
    features: [
      "Custom Laser / Studio Production",
      "High Durability & Detail",
      "No Minimum Order Quantity"
    ]
  };
  allProducts.push(newProduct);
  saveProducts(allProducts);
  await fb.saveSingleProductToFirebase(newProduct);
  res.redirect('/admin?tab=products');
});

// Admin: Delete Product
app.post('/admin/products/delete', requireAdmin, async (req, res) => {
  const { productId } = req.body || {};
  let allProducts = getProducts();
  allProducts = allProducts.filter(p => p.id !== parseInt(productId, 10));
  saveProducts(allProducts);
  await fb.deleteProductFromFirebase(productId);
  res.redirect('/admin?tab=products');
});

// Admin: Toggle Product Options
app.post('/admin/products/toggle-option', requireAdmin, async (req, res) => {
  const { productId, optionType, optionValue, enabled } = req.body || {};
  const allProducts = getProducts();
  const prod = allProducts.find(p => p.id === parseInt(productId, 10));
  if (prod) {
    if (!prod.disabledOptions) prod.disabledOptions = [];
    const optKey = `${optionType}:${optionValue}`;
    if (enabled === 'false') {
      if (!prod.disabledOptions.includes(optKey)) prod.disabledOptions.push(optKey);
    } else {
      prod.disabledOptions = prod.disabledOptions.filter(k => k !== optKey);
    }
    saveProducts(allProducts);
    await fb.saveSingleProductToFirebase(prod);
  }
  res.redirect('/admin?tab=options');
});

// Admin: Update Customer Suggestion Status
app.post('/admin/suggestions/status', requireAdmin, async (req, res) => {
  const { suggestionId, status } = req.body || {};
  const suggestions = getSuggestions();
  const sugg = suggestions.find(s => s.id === parseInt(suggestionId, 10));
  if (sugg) {
    sugg.status = status;
    saveSuggestions(suggestions);
  }
  await fb.updateSuggestionStatusInFirebase(suggestionId, status);
  res.redirect('/admin?tab=suggestions');
});

// API Placeholder Fallback
app.get('/api/placeholder/:width/:height', (req, res) => {
  const { width, height } = req.params;
  const text = req.query.text || 'GOODYGUYS';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" style="stop-color:#111114"/>
        <stop offset="100%" style="stop-color:#1e1e24"/>
      </linearGradient>
    </defs>
    <rect width="100%" height="100%" fill="url(#bg)" rx="8"/>
    <text x="50%" y="50%" text-anchor="middle" dy=".3em" fill="#ff1744" font-family="'Space Grotesk',sans-serif" font-size="20" font-weight="bold">${text}</text>
  </svg>`;
  res.setHeader('Content-Type', 'image/svg+xml');
  res.send(svg);
});

// ============================================================================
// ERROR HANDLING MIDDLEWARE (CWE-209 Stack Trace Leakage & Custom 404)
// ============================================================================
app.use((err, req, res, next) => {
  console.error('[Workshop Server Error]:', err.message || err);
  if (res.headersSent) {
    return next(err);
  }
  res.status(500).render('error', {
    title: '500 - Server Error | GOODYGUYS',
    message: err.message && err.message.includes('format')
      ? err.message
      : 'Our studio server encountered a temporary issue processing your request. Rest assured your session is safe.'
  });
});

// Custom 404 Catch-All
app.use((req, res) => {
  res.status(404).render('404', {
    title: '404 - Drop Not Found | GOODYGUYS',
    allProducts: getProducts()
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`🚀 GOODYGUYS Studio running at http://localhost:${PORT}`);
  });
}

module.exports = app;

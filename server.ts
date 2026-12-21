import express from 'express';
import type { Request, Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type UserRole = 'Farmer' | 'Buyer' | 'Admin';
type CropCategory = 'Vegetables' | 'Fruits' | 'Grains';

interface StoredUser {
  id: number;
  name: string;
  phone: string;
  passwordHash: string;
  pinHash: string | null;
  role: UserRole;
}

interface StoredCrop {
  id: number;
  farmer_id: number;
  name: string;
  category: CropCategory;
  stock_kg: number;
  price_per_kg: number;
  harvest_date: string;
  image_url: string | null;
}

interface StoredOrder {
  id: number;
  order_code: string;
  buyer_id: number;
  buyer_name: string;
  buyer_phone: string;
  delivery_address: string;
  crop_id: number | null;
  crop_name: string;
  farmer_id: number;
  quantity: number;
  total_price: number;
  status: string;
  payment_method: string;
  order_date: string;
}

interface StoredNotification {
  id: number;
  user_id: number;
  message: string;
  is_read: boolean;
  created_at: string;
}

interface StoredChatMessage {
  id: number;
  from: string;
  from_role: 'Buyer' | 'Farmer';
  to: 'Buyer' | 'Farmer';
  msg: string;
  time: string;
}

function hashSecret(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

function verifySecret(secret: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(secret, salt, 32);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function toPublicUser(u: StoredUser) {
  return {
    id: u.id,
    name: u.name,
    phone: u.phone,
    role: u.role,
    hasPin: Boolean(u.pinHash),
  };
}

function formatNowTime(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function formatDisplayDate(d: Date): string {
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

// --- In-memory store seeded from the original AgriDirect JSON datasets ---
const users: StoredUser[] = [
  {
    id: 1,
    name: 'Rahim Mia',
    phone: '01700000001',
    passwordHash: hashSecret('1234'),
    pinHash: null,
    role: 'Farmer',
  },
  {
    id: 2,
    name: 'Tanjila Akter',
    phone: '01700000002',
    passwordHash: hashSecret('1234'),
    pinHash: null,
    role: 'Buyer',
  },
];

// Initial crops ported from AgriDirect/my_crops_data.json
const crops: StoredCrop[] = [
  { id: 1, farmer_id: 1, name: 'Garlic', category: 'Vegetables', stock_kg: 1.0, price_per_kg: 30.0, harvest_date: '2026-08-09', image_url: null },
  { id: 2, farmer_id: 1, name: 'Ginger', category: 'Vegetables', stock_kg: 2.0, price_per_kg: 40.0, harvest_date: '2026-08-09', image_url: null },
  { id: 3, farmer_id: 1, name: 'Brinjal', category: 'Vegetables', stock_kg: 3.0, price_per_kg: 20.0, harvest_date: '2026-08-09', image_url: null },
  { id: 4, farmer_id: 1, name: 'Cucumber', category: 'Vegetables', stock_kg: 2.0, price_per_kg: 20.0, harvest_date: '2026-08-09', image_url: null },
  { id: 5, farmer_id: 1, name: 'Bottle Gourd', category: 'Vegetables', stock_kg: 1.0, price_per_kg: 30.0, harvest_date: '2026-08-09', image_url: null },
  { id: 6, farmer_id: 1, name: 'Pumpkin', category: 'Vegetables', stock_kg: 3.0, price_per_kg: 15.0, harvest_date: '2026-08-09', image_url: null },
  { id: 7, farmer_id: 1, name: 'Bitter Gourd', category: 'Vegetables', stock_kg: 3.0, price_per_kg: 20.0, harvest_date: '2026-08-09', image_url: null },
  { id: 8, farmer_id: 1, name: 'Okra', category: 'Vegetables', stock_kg: 2.0, price_per_kg: 20.0, harvest_date: '2026-08-09', image_url: null },
  { id: 9, farmer_id: 1, name: 'Organic Potato', category: 'Vegetables', stock_kg: 100.0, price_per_kg: 40.0, harvest_date: '2026-08-10', image_url: null },
  { id: 10, farmer_id: 1, name: 'Green Chili', category: 'Vegetables', stock_kg: 25.0, price_per_kg: 120.0, harvest_date: '2026-08-10', image_url: null },
  { id: 11, farmer_id: 1, name: 'Mango', category: 'Fruits', stock_kg: 3.0, price_per_kg: 30.0, harvest_date: '2026-08-11', image_url: null },
];

// Initial orders ported from AgriDirect/orders_history.json
const orders: StoredOrder[] = [
  {
    id: 1,
    order_code: 'ORD-001019',
    buyer_id: 2,
    buyer_name: 'Tanjila Akter',
    buyer_phone: '01700000002',
    delivery_address: 'Nawabganj, Dhaka',
    crop_id: 2,
    crop_name: 'Ginger',
    farmer_id: 1,
    quantity: 1.0,
    total_price: 40.0,
    status: 'Pending',
    payment_method: 'bKash',
    order_date: '11 Aug 2026, 12:10 AM',
  },
  {
    id: 2,
    order_code: 'ORD-001019-B',
    buyer_id: 2,
    buyer_name: 'Tanjila Akter',
    buyer_phone: '01700000002',
    delivery_address: 'Nawabganj, Dhaka',
    crop_id: 3,
    crop_name: 'Brinjal',
    farmer_id: 1,
    quantity: 2.0,
    total_price: 40.0,
    status: 'Pending',
    payment_method: 'bKash',
    order_date: '11 Aug 2026, 12:10 AM',
  },
  {
    id: 3,
    order_code: 'ORD-232519',
    buyer_id: 2,
    buyer_name: 'Belal',
    buyer_phone: '03333333333',
    delivery_address: 'Nawabgonj, Dhaka',
    crop_id: 1,
    crop_name: 'Garlic',
    farmer_id: 1,
    quantity: 1.0,
    total_price: 30.0,
    status: 'Reviewed: 5 Stars - Very fresh farm garlic!',
    payment_method: 'bKash',
    order_date: '10 Aug 2026, 11:25 PM',
  },
  {
    id: 4,
    order_code: 'ORD-230524',
    buyer_id: 2,
    buyer_name: 'Belal',
    buyer_phone: '02222222222',
    delivery_address: 'Kolakopa, Nawabgonj',
    crop_id: 4,
    crop_name: 'Cucumber',
    farmer_id: 1,
    quantity: 2.0,
    total_price: 40.0,
    status: 'Pending',
    payment_method: 'bKash / Nagad',
    order_date: '09 Aug 2026, 11:05 PM',
  },
];

// Initial notifications ported from AgriDirect/my_crops_data.json
const notifications: StoredNotification[] = [
  { id: 1, user_id: 1, message: '🌾 Farmer added 3.0 kg of Mango.', is_read: false, created_at: '11 Aug 2026' },
  { id: 2, user_id: 1, message: '🌾 Farmer added 25.0 kg of Green Chili.', is_read: false, created_at: '10 Aug 2026' },
  { id: 3, user_id: 1, message: '🌾 Farmer added 100.0 kg of Organic Potato.', is_read: true, created_at: '10 Aug 2026' },
  { id: 4, user_id: 1, message: '✅ Added Okra to inventory.', is_read: true, created_at: '09 Aug 2026' },
  { id: 5, user_id: 2, message: '✔ Order Confirmed: 1.0kg Ginger (Tk 40) via bKash', is_read: false, created_at: '11 Aug 2026' },
];

// Initial chat messages ported from AgriDirect/chat_messages.json
const chatMessages: StoredChatMessage[] = [
  { id: 1, from: 'alam', from_role: 'Buyer', to: 'Farmer', msg: 'দাম কি কমানো যাবে?', time: '21:40' },
  { id: 2, from: 'Rahim Mia', from_role: 'Farmer', to: 'Buyer', msg: 'Yes, stock is available.', time: '21:41' },
];

const wholesalePrices = [
  { id: 1, icon: '🍅', name: 'Tomato', range: 'Tk 20-25 /kg' },
  { id: 2, icon: '🥔', name: 'Potato', range: 'Tk 35-40 /kg' },
  { id: 3, icon: '🧅', name: 'Onion', range: 'Tk 80-90 /kg' },
  { id: 4, icon: '🌶️', name: 'Green Chili', range: 'Tk 120-140 /kg' },
];

let nextUserId = users.length + 1;
let nextCropId = crops.length + 1;
let nextOrderId = orders.length + 1;
let nextNotifId = notifications.length + 1;
let nextChatId = chatMessages.length + 1;

const ALLOWED_CATEGORIES: CropCategory[] = ['Vegetables', 'Fruits', 'Grains'];
const ALLOWED_PAYMENTS = ['bKash', 'Nagad', 'Bank', 'Cash'];

const app = express();
app.use(express.json({ limit: '5mb' }));

// --- Auth Routes ---
app.post('/api/auth/login', (req: Request, res: Response) => {
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';

  if (!phone || !password) {
    return res.status(400).json({ error: 'সব ফিল্ড পূরণ করুন!' });
  }

  const user = users.find((u) => u.phone === phone);
  if (!user || !verifySecret(password, user.passwordHash)) {
    return res.status(401).json({ error: 'ফোন নম্বর বা পাসওয়ার্ড ভুল!' });
  }

  return res.json({ user: toPublicUser(user) });
});

app.post('/api/auth/register', (req: Request, res: Response) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
  const roleRaw = typeof req.body?.role === 'string' ? req.body.role : 'Buyer';

  if (!name || !phone || !password) {
    return res.status(400).json({ error: 'সব ফিল্ড সঠিকভাবে পূরণ করুন!' });
  }

  if (users.some((u) => u.phone === phone)) {
    return res.status(409).json({ error: 'এই ফোন নম্বরে আগে থেকেই অ্যাকাউন্ট আছে!' });
  }

  const role: UserRole =
    roleRaw.includes('Farmer') || roleRaw.includes('কৃষক') ? 'Farmer' : 'Buyer';

  const newUser: StoredUser = {
    id: nextUserId++,
    name,
    phone,
    passwordHash: hashSecret(password),
    pinHash: null,
    role,
  };
  users.push(newUser);

  return res.status(201).json({ user: toPublicUser(newUser) });
});

app.post('/api/users/:id/pin', (req: Request, res: Response) => {
  const userId = Number(req.params.id);
  const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
  const user = users.find((u) => u.id === userId);
  if (!user) return res.status(404).json({ error: 'User not found' });
  if (!pin || pin.length < 2) {
    return res.status(400).json({ error: 'Enter a valid PIN' });
  }
  user.pinHash = hashSecret(pin);
  return res.json({ ok: true, hasPin: true });
});

app.post('/api/users/:id/verify-pin', (req: Request, res: Response) => {
  const userId = Number(req.params.id);
  const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
  const user = users.find((u) => u.id === userId);
  if (!user) return res.status(404).json({ error: 'User not found' });
  if (!pin) return res.status(400).json({ error: 'Enter a valid PIN' });

  // Matches original desktop behavior: if no custom PIN is set, any non-empty PIN allows switching.
  if (user.pinHash && !verifySecret(pin, user.pinHash)) {
    return res.status(401).json({ error: 'Incorrect PIN' });
  }
  return res.json({ ok: true });
});

// --- Crops Routes ---
app.get('/api/crops', (req: Request, res: Response) => {
  const category = typeof req.query.category === 'string' ? req.query.category : 'All';
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const farmerIdParam = req.query.farmerId ? Number(req.query.farmerId) : null;

  let result = crops.slice().sort((a, b) => b.id - a.id);
  if (farmerIdParam && Number.isFinite(farmerIdParam)) {
    result = result.filter((c) => c.farmer_id === farmerIdParam);
  }
  if (category && category !== 'All') {
    result = result.filter((c) => c.category === category);
  }
  if (search) {
    result = result.filter((c) => c.name.toLowerCase().includes(search));
  }

  const enriched = result.map((c) => {
    const farmer = users.find((u) => u.id === c.farmer_id);
    return {
      ...c,
      farmer_name: farmer ? farmer.name : 'Verified Farmer',
    };
  });

  return res.json({ crops: enriched });
});

app.post('/api/crops', (req: Request, res: Response) => {
  const farmerId = Number(req.body?.farmer_id);
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const categoryRaw = typeof req.body?.category === 'string' ? req.body.category : 'Vegetables';
  const stockKg = Number(req.body?.stock_kg);
  const pricePerKg = Number(req.body?.price_per_kg);
  const imageUrlRaw = typeof req.body?.image_url === 'string' ? req.body.image_url : null;

  if (!Number.isFinite(farmerId) || !users.some((u) => u.id === farmerId)) {
    return res.status(400).json({ error: 'Invalid farmer account.' });
  }
  if (!name || !Number.isFinite(stockKg) || stockKg <= 0 || !Number.isFinite(pricePerKg) || pricePerKg <= 0) {
    return res.status(400).json({ error: 'Please check your inputs.' });
  }

  const category: CropCategory = ALLOWED_CATEGORIES.includes(categoryRaw as CropCategory)
    ? (categoryRaw as CropCategory)
    : 'Vegetables';

  const safeImageUrl =
    imageUrlRaw && imageUrlRaw.startsWith('data:image/') ? imageUrlRaw : null;

  const newCrop: StoredCrop = {
    id: nextCropId++,
    farmer_id: farmerId,
    name,
    category,
    stock_kg: stockKg,
    price_per_kg: pricePerKg,
    harvest_date: new Date().toISOString().slice(0, 10),
    image_url: safeImageUrl,
  };
  crops.push(newCrop);

  notifications.push({
    id: nextNotifId++,
    user_id: farmerId,
    message: `🌾 Added ${stockKg} kg of ${name} to stock.`,
    is_read: false,
    created_at: formatDisplayDate(new Date()),
  });

  const farmer = users.find((u) => u.id === farmerId);
  return res.status(201).json({
    crop: {
      ...newCrop,
      farmer_name: farmer ? farmer.name : 'Verified Farmer',
    },
  });
});

app.delete('/api/crops/:id', (req: Request, res: Response) => {
  const cropId = Number(req.params.id);
  const idx = crops.findIndex((c) => c.id === cropId);
  if (idx === -1) {
    return res.status(404).json({ error: 'Crop not found' });
  }
  crops.splice(idx, 1);
  return res.json({ ok: true });
});

// --- Orders Routes ---
app.get('/api/orders', (req: Request, res: Response) => {
  const buyerId = req.query.buyerId ? Number(req.query.buyerId) : null;
  const farmerId = req.query.farmerId ? Number(req.query.farmerId) : null;

  let result = orders.slice().sort((a, b) => b.id - a.id);
  if (buyerId && Number.isFinite(buyerId)) {
    result = result.filter((o) => o.buyer_id === buyerId);
  }
  if (farmerId && Number.isFinite(farmerId)) {
    result = result.filter((o) => o.farmer_id === farmerId);
  }
  return res.json({ orders: result });
});

app.post('/api/orders', (req: Request, res: Response) => {
  const buyerId = Number(req.body?.buyer_id);
  const buyerName = typeof req.body?.buyer_name === 'string' ? req.body.buyer_name.trim() : '';
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  const address = typeof req.body?.address === 'string' ? req.body.address.trim() : '';
  const paymentMethodRaw =
    typeof req.body?.payment_method === 'string' ? req.body.payment_method : 'bKash';
  const isPreorder = Boolean(req.body?.is_preorder);
  const items = Array.isArray(req.body?.items) ? req.body.items : [];

  if (!Number.isFinite(buyerId) || !phone || !address || items.length === 0) {
    return res.status(400).json({ error: 'Please fill in Phone, Address, and Cart items!' });
  }

  const paymentMethod = ALLOWED_PAYMENTS.includes(paymentMethodRaw) ? paymentMethodRaw : 'bKash';
  const created: StoredOrder[] = [];
  const dateStr = formatDisplayDate(new Date());

  for (const rawItem of items) {
    const cropId = Number(rawItem?.crop_id);
    const qty = Number(rawItem?.qty);
    const crop = crops.find((c) => c.id === cropId);
    if (!crop || !Number.isFinite(qty) || qty <= 0) {
      return res.status(400).json({ error: 'Invalid crop or quantity in cart.' });
    }
    if (!isPreorder && qty > crop.stock_kg) {
      return res.status(400).json({ error: `Not enough stock for ${crop.name}.` });
    }
  }

  for (const rawItem of items) {
    const cropId = Number(rawItem.crop_id);
    const qty = Number(rawItem.qty);
    const crop = crops.find((c) => c.id === cropId)!;
    const totalPrice = Number((crop.price_per_kg * qty).toFixed(2));
    const status = isPreorder ? 'Pre-Order' : 'Pending';
    const orderCode = `ORD-${String(Date.now()).slice(-6)}-${nextOrderId}`;

    if (!isPreorder) {
      crop.stock_kg = Number((crop.stock_kg - qty).toFixed(2));
    }

    const newOrder: StoredOrder = {
      id: nextOrderId++,
      order_code: orderCode,
      buyer_id: buyerId,
      buyer_name: buyerName || 'Buyer',
      buyer_phone: phone,
      delivery_address: address,
      crop_id: crop.id,
      crop_name: crop.name,
      farmer_id: crop.farmer_id,
      quantity: qty,
      total_price: totalPrice,
      status,
      payment_method: paymentMethod,
      order_date: dateStr,
    };
    orders.push(newOrder);
    created.push(newOrder);

    notifications.push({
      id: nextNotifId++,
      user_id: buyerId,
      message: `✔ Order Confirmed: ${qty}kg ${crop.name} (Tk ${totalPrice}) via ${paymentMethod}`,
      is_read: false,
      created_at: dateStr,
    });
    notifications.push({
      id: nextNotifId++,
      user_id: crop.farmer_id,
      message: `🛒 New ${isPreorder ? 'Pre-Order' : 'Order'}! ${buyerName || 'Buyer'} bought ${qty}kg ${crop.name} (Tk ${totalPrice})`,
      is_read: false,
      created_at: dateStr,
    });
  }

  return res.status(201).json({ orders: created });
});

app.patch('/api/orders/:id/review', (req: Request, res: Response) => {
  const orderId = Number(req.params.id);
  const stars = Number(req.body?.stars);
  const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim() : '';

  const order = orders.find((o) => o.id === orderId);
  if (!order) return res.status(404).json({ error: 'Order not found' });

  const clampedStars = Number.isFinite(stars) ? Math.min(5, Math.max(1, Math.round(stars))) : 5;
  order.status = `Reviewed: ${clampedStars} Stars - ${comment || 'Good quality!'}`;

  notifications.push({
    id: nextNotifId++,
    user_id: order.farmer_id,
    message: `⭐ New ${clampedStars}-star review on ${order.crop_name}: ${comment || 'Good quality!'}`,
    is_read: false,
    created_at: formatDisplayDate(new Date()),
  });

  return res.json({ order });
});

app.delete('/api/orders/:id', (req: Request, res: Response) => {
  const orderId = Number(req.params.id);
  const idx = orders.findIndex((o) => o.id === orderId);
  if (idx === -1) return res.status(404).json({ error: 'Order not found' });
  orders.splice(idx, 1);
  return res.json({ ok: true });
});

// --- Notifications Routes ---
app.get('/api/notifications', (req: Request, res: Response) => {
  const userId = Number(req.query.userId);
  if (!Number.isFinite(userId)) {
    return res.status(400).json({ error: 'userId is required' });
  }
  const items = notifications
    .filter((n) => n.user_id === userId)
    .sort((a, b) => b.id - a.id)
    .slice(0, 15);
  const unreadCount = items.filter((n) => !n.is_read).length;
  return res.json({ notifications: items, unreadCount });
});

app.post('/api/notifications/mark-read', (req: Request, res: Response) => {
  const userId = Number(req.body?.userId);
  if (!Number.isFinite(userId)) {
    return res.status(400).json({ error: 'userId is required' });
  }
  for (const n of notifications) {
    if (n.user_id === userId) n.is_read = true;
  }
  return res.json({ ok: true });
});

// --- Chat Messages Routes ---
app.get('/api/messages', (_req: Request, res: Response) => {
  return res.json({ messages: chatMessages });
});

app.post('/api/messages', (req: Request, res: Response) => {
  const from = typeof req.body?.from === 'string' ? req.body.from.trim() : '';
  const fromRole = req.body?.from_role === 'Farmer' ? 'Farmer' : 'Buyer';
  const msg = typeof req.body?.msg === 'string' ? req.body.msg.trim() : '';

  if (!from || !msg) {
    return res.status(400).json({ error: 'Message cannot be empty' });
  }

  const entry: StoredChatMessage = {
    id: nextChatId++,
    from,
    from_role: fromRole,
    to: fromRole === 'Farmer' ? 'Buyer' : 'Farmer',
    msg,
    time: formatNowTime(),
  };
  chatMessages.push(entry);
  return res.status(201).json({ message: entry });
});

// --- Wholesale Market Prices Route ---
app.get('/api/market-prices', (req: Request, res: Response) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const items = q
    ? wholesalePrices.filter((p) => p.name.toLowerCase().includes(q))
    : wholesalePrices;
  return res.json({
    weather: {
      city: 'Dhaka',
      temp: '28°C',
      condition: 'Mostly Sunny',
      humidity: '65%',
    },
    prices: items,
  });
});

// --- Vite dev middleware or production static serving ---
const distPath = path.join(__dirname, 'dist');
const useProductionStatic = process.env.NODE_ENV === 'production' && fs.existsSync(distPath);

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  if (useProductionStatic) {
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AgriDirect running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

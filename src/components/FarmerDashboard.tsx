import { useCallback, useEffect, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import type {
  ChatMessage,
  Crop,
  CropCategory,
  NotificationItem,
  OrderRecord,
  UserSession,
} from '../types';
import { Modal } from './Modal';

interface FarmerDashboardProps {
  user: UserSession;
  onSwitchToBuyer: () => void;
  onLogout: () => void;
}

type FarmerTab = 'inventory' | 'weather' | 'orders';

interface WholesalePrice {
  id: number;
  icon: string;
  name: string;
  range: string;
}

export function FarmerDashboard({ user, onSwitchToBuyer, onLogout }: FarmerDashboardProps) {
  const [activeTab, setActiveTab] = useState<FarmerTab>('inventory');
  const [crops, setCrops] = useState<Crop[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [alerts, setAlerts] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [weatherInfo, setWeatherInfo] = useState({
    city: 'Dhaka',
    temp: '28°C',
    condition: 'Mostly Sunny',
    humidity: '65%',
  });
  const [marketPrices, setMarketPrices] = useState<WholesalePrice[]>([]);
  const [priceSearch, setPriceSearch] = useState('');

  // Add crop form
  const [cropName, setCropName] = useState('');
  const [cropCat, setCropCat] = useState<CropCategory>('Vegetables');
  const [cropQty, setCropQty] = useState('');
  const [cropPrice, setCropPrice] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modals
  const [showAlerts, setShowAlerts] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [showSetPin, setShowSetPin] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [showSwitchPin, setShowSwitchPin] = useState(false);
  const [switchPin, setSwitchPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Crop | null>(null);

  const loadCrops = useCallback(async () => {
    const res = await fetch(`/api/crops?farmerId=${user.id}`);
    if (res.ok) {
      const data = await res.json();
      setCrops(data.crops || []);
    }
  }, [user.id]);

  const loadOrders = useCallback(async () => {
    const res = await fetch(`/api/orders?farmerId=${user.id}`);
    if (res.ok) {
      const data = await res.json();
      setOrders(data.orders || []);
    }
  }, [user.id]);

  const loadAlerts = useCallback(async () => {
    const res = await fetch(`/api/notifications?userId=${user.id}`);
    if (res.ok) {
      const data = await res.json();
      setAlerts(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    }
  }, [user.id]);

  const loadMarketPrices = useCallback(async (q = '') => {
    const res = await fetch(`/api/market-prices?q=${encodeURIComponent(q)}`);
    if (res.ok) {
      const data = await res.json();
      setWeatherInfo(data.weather);
      setMarketPrices(data.prices || []);
    }
  }, []);

  const loadMessages = useCallback(async () => {
    const res = await fetch('/api/messages');
    if (res.ok) {
      const data = await res.json();
      setMessages(data.messages || []);
    }
  }, []);

  useEffect(() => {
    loadCrops();
    loadAlerts();
    loadMarketPrices();
  }, [loadCrops, loadAlerts, loadMarketPrices]);

  useEffect(() => {
    if (activeTab === 'orders') loadOrders();
  }, [activeTab, loadOrders]);

  function handleImageSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setBanner({ type: 'error', text: 'Please select a valid image file.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleAddCrop(e: FormEvent) {
    e.preventDefault();
    setBanner(null);
    const qty = Number(cropQty);
    const price = Number(cropPrice);
    if (!cropName.trim() || !Number.isFinite(qty) || qty <= 0 || !Number.isFinite(price) || price <= 0) {
      setBanner({ type: 'error', text: 'Please check your inputs.' });
      return;
    }

    const res = await fetch('/api/crops', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        farmer_id: user.id,
        name: cropName.trim(),
        category: cropCat,
        stock_kg: qty,
        price_per_kg: price,
        image_url: imageDataUrl,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBanner({ type: 'error', text: data.error || 'Could not add crop.' });
      return;
    }

    setCropName('');
    setCropQty('');
    setCropPrice('');
    setImageDataUrl(null);
    setBanner({ type: 'success', text: 'Crop added to inventory!' });
    loadCrops();
    loadAlerts();
  }

  async function confirmDeleteCrop() {
    if (!deleteTarget) return;
    const res = await fetch(`/api/crops/${deleteTarget.id}`, { method: 'DELETE' });
    if (res.ok) {
      setDeleteTarget(null);
      setBanner({ type: 'success', text: `${deleteTarget.name} removed from stock.` });
      loadCrops();
    }
  }

  async function openAlertsModal() {
    await loadAlerts();
    setShowAlerts(true);
    await fetch('/api/notifications/mark-read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: user.id }),
    });
    setUnreadCount(0);
  }

  async function openChatModal() {
    await loadMessages();
    setShowChat(true);
  }

  async function handleSendMessage(e: FormEvent) {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const res = await fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: user.name, from_role: 'Farmer', msg: chatInput.trim() }),
    });
    if (res.ok) {
      setChatInput('');
      loadMessages();
    }
  }

  async function handleSavePin(e: FormEvent) {
    e.preventDefault();
    setPinError(null);
    const res = await fetch(`/api/users/${user.id}/pin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: newPin }),
    });
    const data = await res.json();
    if (!res.ok) {
      setPinError(data.error || 'Enter a valid PIN');
      return;
    }
    setNewPin('');
    setShowSetPin(false);
    setBanner({ type: 'success', text: 'PIN Saved' });
  }

  async function handleVerifySwitch(e: FormEvent) {
    e.preventDefault();
    setPinError(null);
    const res = await fetch(`/api/users/${user.id}/verify-pin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: switchPin }),
    });
    const data = await res.json();
    if (!res.ok) {
      setPinError(data.error || 'Enter a valid PIN');
      return;
    }
    setSwitchPin('');
    setShowSwitchPin(false);
    onSwitchToBuyer();
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f0f4f8]">
      {/* Top Navigation Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 bg-[#064e3b] px-6 py-3.5 text-white shadow">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[22px] font-bold text-[#34d399]">🌱 AgriDirect</span>
          <span className="text-xs font-bold text-[#a7f3d0]">| FARMER HUB</span>
          <span className="ml-2 text-[15px] text-white">👤 {user.name} (NID Verified ☑)</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openAlertsModal}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              unreadCount > 0
                ? 'bg-[#ef4444] text-white hover:bg-[#dc2626]'
                : 'bg-[#fbbf24] text-black hover:bg-[#f59e0b]'
            }`}
          >
            🔔 Alerts ({unreadCount})
          </button>
          <button
            type="button"
            onClick={openChatModal}
            className="cursor-pointer rounded-md bg-[#f97316] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#ea580c]"
          >
            💬 Messages
          </button>
          <button
            type="button"
            onClick={() => {
              setPinError(null);
              setShowSetPin(true);
            }}
            className="cursor-pointer rounded-md bg-[#f59e0b] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#d97706]"
          >
            🔑 Set PIN
          </button>
          <button
            type="button"
            onClick={() => {
              setPinError(null);
              setShowSwitchPin(true);
            }}
            className="cursor-pointer rounded-md bg-[#3b82f6] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2563eb]"
          >
            🔄 Switch to Buyer
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="cursor-pointer rounded-md bg-[#ef4444] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#dc2626]"
          >
            Logout
          </button>
        </div>
      </header>

      {/* Segmented Tabs */}
      <div className="flex justify-center px-4 py-5">
        <div className="inline-flex flex-wrap rounded-lg bg-slate-300 p-1">
          {[
            { id: 'inventory' as const, label: '📦 Inventory & Add Crop' },
            { id: 'weather' as const, label: '⛅ Weather & Market' },
            { id: 'orders' as const, label: '📜 Orders & Reviews' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`cursor-pointer rounded-md px-4 py-1.5 text-[13px] font-bold transition ${
                activeTab === tab.id
                  ? 'bg-[#059669] text-white shadow'
                  : 'text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 pb-8">
        {banner && (
          <div
            className={`mb-4 flex items-center justify-between rounded-lg border px-4 py-2 text-sm font-medium ${
              banner.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            <span>{banner.text}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="cursor-pointer text-xs underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeTab === 'inventory' && (
          <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
            {/* Add Crop Panel */}
            <section className="h-fit rounded-[15px] border border-[#e2e8f0] bg-white p-6">
              <h2 className="mb-5 text-center text-xl font-bold text-[#0f172a]">Add Crop 🌾</h2>
              <form onSubmit={handleAddCrop} className="space-y-3.5">
                <input
                  type="text"
                  value={cropName}
                  onChange={(e) => setCropName(e.target.value)}
                  placeholder="Crop Name"
                  className="h-9 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-[#10b981]"
                />
                <select
                  value={cropCat}
                  onChange={(e) => setCropCat(e.target.value as CropCategory)}
                  className="h-9 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-[#10b981]"
                >
                  <option value="Vegetables">Vegetables</option>
                  <option value="Fruits">Fruits</option>
                  <option value="Grains">Grains</option>
                </select>
                <input
                  type="number"
                  step="any"
                  min="0.1"
                  value={cropQty}
                  onChange={(e) => setCropQty(e.target.value)}
                  placeholder="Quantity (kg)"
                  className="h-9 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-[#10b981]"
                />
                <input
                  type="number"
                  step="any"
                  min="0.1"
                  value={cropPrice}
                  onChange={(e) => setCropPrice(e.target.value)}
                  placeholder="Price per kg (Tk)"
                  className="h-9 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-[#10b981]"
                />
                <label
                  className={`flex h-9 w-full cursor-pointer items-center justify-center rounded-md text-xs font-semibold text-white transition ${
                    imageDataUrl ? 'bg-[#10b981]' : 'bg-[#475569] hover:bg-[#334155]'
                  }`}
                >
                  {imageDataUrl ? '✔️ Image Added' : '🖼️ Add Image'}
                  <input type="file" accept="image/*" onChange={handleImageSelect} className="hidden" />
                </label>
                {imageDataUrl && (
                  <img
                    src={imageDataUrl}
                    alt="Preview"
                    className="mx-auto h-16 w-16 rounded-md border border-slate-200 object-cover"
                  />
                )}
                <button
                  type="submit"
                  className="h-[45px] w-full cursor-pointer rounded-md bg-[#10b981] text-[15px] font-bold text-white transition hover:bg-[#059669]"
                >
                  + Add to Stock
                </button>
              </form>
            </section>

            {/* Inventory List */}
            <section className="max-h-[560px] overflow-y-auto rounded-[15px] border border-[#e2e8f0] bg-white p-4">
              {crops.length === 0 ? (
                <p className="py-12 text-center text-sm text-[#64748b]">
                  No crops in inventory yet. Add your first crop on the left.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {crops.map((crop) => (
                    <div
                      key={crop.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#e2e8f0] bg-[#f8fafc] px-4 py-3"
                    >
                      <div className="flex items-center gap-3.5">
                        {crop.image_url ? (
                          <img
                            src={crop.image_url}
                            alt={crop.name}
                            className="h-[60px] w-[60px] rounded-md object-cover"
                          />
                        ) : (
                          <div className="flex h-[60px] w-[60px] items-center justify-center rounded-md bg-emerald-50 text-3xl">
                            🌾
                          </div>
                        )}
                        <div>
                          <p className="text-[15px] font-bold text-[#0f172a]">
                            {crop.name} ({crop.category})
                          </p>
                          <p className="text-sm font-medium text-[#475569]">
                            Stock: {crop.stock_kg} kg | Tk {crop.price_per_kg}/kg
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setDeleteTarget(crop)}
                        className="cursor-pointer rounded-md bg-[#ef4444] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#dc2626]"
                      >
                        🗑️ Delete
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'weather' && (
          <div className="space-y-5">
            <div className="rounded-[15px] bg-[#0ea5e9] px-6 py-10 text-center text-white shadow">
              <h2 className="text-2xl font-bold">🌤️ Current Weather: {weatherInfo.city}</h2>
              <p className="mt-2 text-base">
                {weatherInfo.temp} | {weatherInfo.condition} | Humidity: {weatherInfo.humidity}
              </p>
            </div>

            <div className="rounded-[15px] border border-[#e2e8f0] bg-white p-6">
              <h3 className="mb-5 text-center text-lg font-bold text-[#0f172a]">
                📈 Wholesale Market Prices (পাইকারি বাজার)
              </h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  loadMarketPrices(priceSearch);
                }}
                className="mx-auto mb-5 flex max-w-lg gap-2.5"
              >
                <input
                  type="text"
                  value={priceSearch}
                  onChange={(e) => {
                    setPriceSearch(e.target.value);
                    loadMarketPrices(e.target.value);
                  }}
                  placeholder="Search wholesale crop prices..."
                  className="h-9 flex-1 rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-[#3b82f6]"
                />
                <button
                  type="submit"
                  className="cursor-pointer rounded-md bg-[#3b82f6] px-4 text-xs font-semibold text-white hover:bg-[#2563eb]"
                >
                  Search Price
                </button>
              </form>

              <div className="space-y-2 rounded-[10px] bg-[#f8fafc] p-5">
                {marketPrices.length === 0 ? (
                  <p className="text-sm text-[#64748b]">No matching wholesale prices found.</p>
                ) : (
                  marketPrices.map((p) => (
                    <p key={p.id} className="text-base text-[#0f172a]">
                      {p.icon} {p.name}: {p.range}
                    </p>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'orders' && (
          <div className="rounded-[15px] border border-[#e2e8f0] bg-white p-5">
            <h2 className="mb-4 text-xl font-bold text-[#0f172a]">Customer Orders & Feedback</h2>
            {orders.length === 0 ? (
              <p className="py-10 text-center text-sm text-[#64748b]">No orders received yet.</p>
            ) : (
              <div className="space-y-3">
                {orders.map((o) => {
                  const isPreOrder = o.status.includes('Pre-Order');
                  const hasReview = o.status.includes('Reviewed:');
                  return (
                    <div
                      key={o.id}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-[10px] border border-[#e2e8f0] bg-[#f8fafc] px-5 py-4"
                    >
                      <div className="space-y-1 text-sm text-[#0f172a]">
                        <p className="font-semibold">
                          📦 {o.crop_name} ({o.quantity} kg){' '}
                          <span className="ml-1 rounded bg-slate-200 px-1.5 py-0.5 text-[11px] font-bold">
                            {isPreOrder ? '[PRE-ORDER]' : '[REGULAR]'}
                          </span>
                        </p>
                        <p className="text-[#475569]">
                          📅 Ordered on: {o.order_date} | Paid: Tk {o.total_price} ({o.payment_method})
                        </p>
                      </div>
                      {hasReview ? (
                        <div className="rounded bg-[#fef3c7] px-3 py-2 text-xs font-bold text-[#b45309]">
                          <p>Buyer Feedback:</p>
                          <p>{o.status}</p>
                        </div>
                      ) : (
                        <span className="text-xs font-medium text-[#94a3b8]">⏳ No review yet</span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Modals */}
      {showAlerts && (
        <Modal title="🔔 Smart Alerts" onClose={() => setShowAlerts(false)}>
          <div className="max-h-80 space-y-3 overflow-y-auto">
            {alerts.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#64748b]">No new alerts.</p>
            ) : (
              alerts.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-lg border border-slate-200 px-3 py-2 text-sm ${
                    n.is_read ? 'text-[#64748b]' : 'bg-emerald-50/50 font-semibold text-[#0f172a]'
                  }`}
                >
                  {n.message}
                </div>
              ))
            )}
          </div>
        </Modal>
      )}

      {showChat && (
        <Modal title="💬 Live Chat with Buyers" onClose={() => setShowChat(false)}>
          <div className="mb-3 max-h-72 space-y-2.5 overflow-y-auto rounded-lg border border-slate-200 bg-[#f8fafc] p-3">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`rounded-lg px-3 py-2 text-sm ${
                  m.from_role === 'Farmer' ? 'ml-6 bg-emerald-100 text-emerald-950' : 'mr-6 bg-white border border-slate-200 text-slate-900'
                }`}
              >
                <p className="text-[11px] font-bold text-slate-500">
                  {m.from_role} ({m.from}) • {m.time}
                </p>
                <p className="mt-0.5">{m.msg}</p>
              </div>
            ))}
          </div>
          <form onSubmit={handleSendMessage} className="flex gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Type reply..."
              className="h-9 flex-1 rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-[#10b981]"
            />
            <button
              type="submit"
              className="cursor-pointer rounded-md bg-[#10b981] px-4 text-xs font-semibold text-white hover:bg-[#059669]"
            >
              Send
            </button>
          </form>
        </Modal>
      )}

      {showSetPin && (
        <Modal title="Security" onClose={() => setShowSetPin(false)} maxWidth="max-w-xs">
          <form onSubmit={handleSavePin} className="space-y-3">
            <label className="block text-sm font-bold text-[#0f172a]">Enter New PIN:</label>
            <input
              type="password"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              className="h-9 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-[#10b981]"
            />
            {pinError && <p className="text-xs text-red-600">{pinError}</p>}
            <button
              type="submit"
              className="h-9 w-full cursor-pointer rounded-md bg-[#10b981] text-sm font-semibold text-white hover:bg-[#059669]"
            >
              Save PIN
            </button>
          </form>
        </Modal>
      )}

      {showSwitchPin && (
        <Modal title="Security Check" onClose={() => setShowSwitchPin(false)} maxWidth="max-w-xs">
          <form onSubmit={handleVerifySwitch} className="space-y-3">
            <label className="block text-sm font-bold text-[#0f172a]">Enter PIN to switch:</label>
            <input
              type="password"
              value={switchPin}
              onChange={(e) => setSwitchPin(e.target.value)}
              placeholder={user.hasPin ? 'Your saved PIN' : 'Any PIN'}
              className="h-9 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-[#3b82f6]"
            />
            {pinError && <p className="text-xs text-red-600">{pinError}</p>}
            <button
              type="submit"
              className="h-9 w-full cursor-pointer rounded-md bg-[#3b82f6] text-sm font-semibold text-white hover:bg-[#2563eb]"
            >
              Verify
            </button>
          </form>
        </Modal>
      )}

      {deleteTarget && (
        <Modal title="Confirm Delete" onClose={() => setDeleteTarget(null)} maxWidth="max-w-xs">
          <p className="mb-4 text-sm text-[#475569]">
            Delete <strong>{deleteTarget.name}</strong> from stock?
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="cursor-pointer rounded-md bg-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDeleteCrop}
              className="cursor-pointer rounded-md bg-[#ef4444] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#dc2626]"
            >
              Delete
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

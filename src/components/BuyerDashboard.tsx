import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type {
  CartItem,
  ChatMessage,
  Crop,
  NotificationItem,
  OrderRecord,
  UserSession,
} from '../types';
import { Modal } from './Modal';

interface BuyerDashboardProps {
  user: UserSession;
  onSwitchToFarmer: () => void;
  onLogout: () => void;
}

type BuyerTab = 'marketplace' | 'cart' | 'history';
const CATEGORIES = ['All', 'Vegetables', 'Fruits', 'Grains'] as const;

export function BuyerDashboard({ user, onSwitchToFarmer, onLogout }: BuyerDashboardProps) {
  const [activeTab, setActiveTab] = useState<BuyerTab>('marketplace');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [search, setSearch] = useState('');
  const [products, setProducts] = useState<Crop[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [alerts, setAlerts] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Quantity modal (for Cart or Pre-Order)
  const [qtyTarget, setQtyTarget] = useState<{ product: Crop; isPreorder: boolean } | null>(null);
  const [qtyInput, setQtyInput] = useState('1');
  const [qtyError, setQtyError] = useState<string | null>(null);

  // Checkout modal
  const [checkoutMode, setCheckoutMode] = useState<'cart' | 'preorder' | null>(null);
  const [checkoutItems, setCheckoutItems] = useState<CartItem[]>([]);
  const [payPhone, setPayPhone] = useState(user.phone || '');
  const [payAddress, setPayAddress] = useState('');
  const [payMethod, setPayMethod] = useState<'bKash' | 'Nagad' | 'Bank' | 'Cash'>('bKash');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  // Review & Delete modals
  const [reviewOrder, setReviewOrder] = useState<OrderRecord | null>(null);
  const [reviewStars, setReviewStars] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [deleteOrderTarget, setDeleteOrderTarget] = useState<OrderRecord | null>(null);

  // Alerts, Chat, PIN modals
  const [showAlerts, setShowAlerts] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [showSetPin, setShowSetPin] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [showSwitchPin, setShowSwitchPin] = useState(false);
  const [switchPin, setSwitchPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  const loadMarketplace = useCallback(async (cat: string, q: string) => {
    const res = await fetch(
      `/api/crops?category=${encodeURIComponent(cat)}&search=${encodeURIComponent(q)}`
    );
    if (res.ok) {
      const data = await res.json();
      setProducts(data.crops || []);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    const res = await fetch(`/api/orders?buyerId=${user.id}`);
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

  const loadMessages = useCallback(async () => {
    const res = await fetch('/api/messages');
    if (res.ok) {
      const data = await res.json();
      setMessages(data.messages || []);
    }
  }, []);

  useEffect(() => {
    loadMarketplace(category, search);
  }, [category, search, loadMarketplace]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  useEffect(() => {
    if (activeTab === 'history') loadHistory();
  }, [activeTab, loadHistory]);

  function openQtyModal(product: Crop, isPreorder: boolean) {
    setQtyTarget({ product, isPreorder });
    setQtyInput('1');
    setQtyError(null);
  }

  function handleConfirmQty(e: FormEvent) {
    e.preventDefault();
    if (!qtyTarget) return;
    const q = Number(qtyInput);
    if (!Number.isFinite(q) || q <= 0) {
      setQtyError('Enter a valid number');
      return;
    }
    if (!qtyTarget.isPreorder && q > qtyTarget.product.stock_kg) {
      setQtyError('Invalid quantity! Exceeds available stock.');
      return;
    }

    if (qtyTarget.isPreorder) {
      setCheckoutItems([{ product: qtyTarget.product, qty: q }]);
      setCheckoutMode('preorder');
      setCheckoutError(null);
      setQtyTarget(null);
    } else {
      setCart((prev) => [...prev, { product: qtyTarget.product, qty: q }]);
      setBanner({ type: 'success', text: `${qtyTarget.product.name} added to cart!` });
      setQtyTarget(null);
    }
  }

  function openCartCheckout() {
    if (cart.length === 0) {
      setBanner({ type: 'error', text: 'Please add items to cart first.' });
      return;
    }
    setCheckoutItems(cart);
    setCheckoutMode('cart');
    setCheckoutError(null);
  }

  async function handleConfirmPayment(e: FormEvent) {
    e.preventDefault();
    setCheckoutError(null);
    if (!payPhone.trim() || !payAddress.trim()) {
      setCheckoutError('Please fill in Phone and Address!');
      return;
    }

    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        buyer_id: user.id,
        buyer_name: user.name,
        phone: payPhone.trim(),
        address: payAddress.trim(),
        payment_method: payMethod,
        is_preorder: checkoutMode === 'preorder',
        items: checkoutItems.map((i) => ({ crop_id: i.product.id, qty: i.qty })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setCheckoutError(data.error || 'Transaction failed.');
      return;
    }

    const wasPreorder = checkoutMode === 'preorder';
    if (!wasPreorder) setCart([]);
    setCheckoutMode(null);
    setCheckoutItems([]);
    setPayAddress('');
    setBanner({
      type: 'success',
      text: wasPreorder ? 'Advance Pre-Order Placed!' : 'Payment Successful! Orders Placed.',
    });
    loadAlerts();
    loadMarketplace(category, search);
    loadHistory();
    setActiveTab('history');
  }

  async function handleSubmitReview(e: FormEvent) {
    e.preventDefault();
    if (!reviewOrder) return;
    const res = await fetch(`/api/orders/${reviewOrder.id}/review`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stars: reviewStars, comment: reviewComment }),
    });
    if (res.ok) {
      setReviewOrder(null);
      setReviewComment('');
      setReviewStars(5);
      setBanner({ type: 'success', text: 'Review Submitted Successfully!' });
      loadHistory();
    }
  }

  async function confirmDeleteOrder() {
    if (!deleteOrderTarget) return;
    const res = await fetch(`/api/orders/${deleteOrderTarget.id}`, { method: 'DELETE' });
    if (res.ok) {
      setDeleteOrderTarget(null);
      loadHistory();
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
      body: JSON.stringify({ from: user.name, from_role: 'Buyer', msg: chatInput.trim() }),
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
    onSwitchToFarmer();
  }

  const cartTotal = cart.reduce((sum, item) => sum + item.product.price_per_kg * item.qty, 0);
  const checkoutTotal = checkoutItems.reduce(
    (sum, item) => sum + item.product.price_per_kg * item.qty,
    0
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#f0f4f8]">
      {/* Top Navigation Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 bg-[#0f172a] px-6 py-3.5 text-white shadow">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[22px] font-bold text-[#38bdf8]">🛒 AgriDirect</span>
          <span className="text-xs font-bold text-[#94a3b8]">| PRO MARKETPLACE</span>
          <span className="ml-2 text-[15px] text-white">Hello, {user.name} 👋</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('cart')}
            className="cursor-pointer rounded-md bg-[#3b82f6] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2563eb]"
          >
            🛍️ Cart ({cart.length})
          </button>
          <button
            type="button"
            onClick={openAlertsModal}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              unreadCount > 0
                ? 'bg-[#ef4444] text-white hover:bg-[#dc2626]'
                : 'bg-[#f1c40f] text-black hover:bg-[#f39c12]'
            }`}
          >
            🔔 Alerts ({unreadCount})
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
            className="cursor-pointer rounded-md bg-[#10b981] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#059669]"
          >
            🔄 Switch to Farmer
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
            { id: 'marketplace' as const, label: '🏪 Marketplace' },
            { id: 'cart' as const, label: '🛒 My Cart' },
            { id: 'history' as const, label: '📜 Order History' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`cursor-pointer rounded-md px-4 py-1.5 text-[13px] font-bold transition ${
                activeTab === tab.id
                  ? 'bg-[#3b82f6] text-white shadow'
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

        {activeTab === 'marketplace' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[22px] font-bold text-[#1e293b]">Fresh Farm Products</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  loadMarketplace(category, search);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search crops..."
                  className="h-9 w-56 rounded-md border border-slate-300 bg-white px-3 text-sm outline-none focus:border-[#3b82f6]"
                />
                <button
                  type="submit"
                  className="cursor-pointer rounded-md bg-[#3b82f6] px-3 text-xs font-semibold text-white hover:bg-[#2563eb]"
                >
                  🔍 Search
                </button>
              </form>
            </div>

            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`cursor-pointer rounded-md px-4 py-1.5 text-xs font-bold transition ${
                    category === cat
                      ? 'bg-[#475569] text-white'
                      : 'bg-[#cbd5e1] text-[#1e293b] hover:bg-slate-300'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="max-h-[540px] space-y-3 overflow-y-auto rounded-[15px] border border-[#e2e8f0] bg-white p-4">
              {products.length === 0 ? (
                <p className="py-12 text-center text-sm text-[#64748b]">No crops found.</p>
              ) : (
                products.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-[10px] border border-[#e2e8f0] bg-[#f8fafc] px-4 py-3.5"
                  >
                    <div className="flex items-center gap-3.5">
                      {p.image_url && (
                        <img
                          src={p.image_url}
                          alt={p.name}
                          className="h-[50px] w-[50px] rounded-md object-cover"
                        />
                      )}
                      <div>
                        <p className="text-[17px] font-bold text-[#0f172a]">🌿 {p.name}</p>
                        <p
                          className={`text-xs ${
                            p.stock_kg > 0 ? 'text-[#64748b]' : 'font-semibold text-[#ef4444]'
                          }`}
                        >
                          {p.stock_kg > 0
                            ? `Stock: ${p.stock_kg} kg`
                            : 'Out of Stock (Available for Pre-order)'}{' '}
                          | Verified Farmer ☑
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-2">
                      <span className="text-base font-bold text-[#10b981]">
                        Tk {p.price_per_kg} /kg
                      </span>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={openChatModal}
                          className="cursor-pointer rounded-md bg-[#f59e0b] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#d97706]"
                        >
                          💬 Chat
                        </button>
                        <button
                          type="button"
                          onClick={() => openQtyModal(p, true)}
                          className="cursor-pointer rounded-md bg-[#8b5cf6] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#7c3aed]"
                        >
                          📅 Pre-Order
                        </button>
                        {p.stock_kg > 0 && (
                          <button
                            type="button"
                            onClick={() => openQtyModal(p, false)}
                            className="cursor-pointer rounded-md bg-[#3b82f6] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2563eb]"
                          >
                            🛒 Add to Cart
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'cart' && (
          <div className="flex flex-col justify-between rounded-[15px] border border-[#e2e8f0] bg-white p-5">
            <div className="min-h-[260px] space-y-2.5">
              {cart.length === 0 ? (
                <p className="py-16 text-center text-[15px] text-[#64748b]">
                  Your cart is empty. Please add items from Marketplace.
                </p>
              ) : (
                cart.map((item, idx) => (
                  <div
                    key={`${item.product.id}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-4 py-3"
                  >
                    <div className="flex flex-wrap items-center gap-4 text-sm text-[#0f172a]">
                      <span className="text-[15px] font-bold">🌿 {item.product.name}</span>
                      <span>
                        {item.qty} kg × Tk {item.product.price_per_kg} = Tk{' '}
                        {(item.product.price_per_kg * item.qty).toFixed(2)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCart((prev) => prev.filter((_, i) => i !== idx))}
                      className="cursor-pointer rounded-md bg-[#ef4444] px-3 py-1 text-xs font-semibold text-white hover:bg-[#dc2626]"
                    >
                      ❌ Remove
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[10px] bg-[#f8fafc] px-5 py-4">
              <span className="text-lg font-bold text-[#0f172a]">
                Total: Tk {cartTotal.toFixed(2)}
              </span>
              <button
                type="button"
                onClick={openCartCheckout}
                className="cursor-pointer rounded-md bg-[#10b981] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#059669]"
              >
                Proceed to Checkout 💳
              </button>
            </div>
          </div>
        )}

        {activeTab === 'history' && (
          <div className="rounded-[15px] border border-[#e2e8f0] bg-white p-5">
            <h2 className="mb-4 text-xl font-bold text-[#0f172a]">My Order History</h2>
            {orders.length === 0 ? (
              <p className="py-12 text-center text-sm text-[#64748b]">No order history found.</p>
            ) : (
              <div className="space-y-3">
                {orders.map((o) => {
                  const isPreOrder = o.status.includes('Pre-Order');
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
                          📅 {o.order_date} | 💳 Tk {o.total_price} via {o.payment_method}
                        </p>
                        {o.status.includes('Reviewed:') && (
                          <p className="text-xs font-semibold text-[#b45309]">{o.status}</p>
                        )}
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setReviewOrder(o);
                            setReviewStars(5);
                            setReviewComment('');
                          }}
                          className="cursor-pointer rounded-md bg-[#f59e0b] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#d97706]"
                        >
                          ⭐ Review
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteOrderTarget(o)}
                          className="cursor-pointer rounded-md bg-[#ef4444] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#dc2626]"
                        >
                          🗑️ Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Modals */}
      {qtyTarget && (
        <Modal
          title={qtyTarget.isPreorder ? 'Pre-Order Quantity' : 'Select Quantity'}
          onClose={() => setQtyTarget(null)}
          maxWidth="max-w-sm"
        >
          <form onSubmit={handleConfirmQty} className="space-y-4 text-center">
            <p className="text-base font-bold text-[#0f172a]">
              {qtyTarget.isPreorder
                ? `Advance Pre-Order: ${qtyTarget.product.name}`
                : `Add ${qtyTarget.product.name} to Cart`}
            </p>
            <input
              type="number"
              step="any"
              min="0.1"
              value={qtyInput}
              onChange={(e) => setQtyInput(e.target.value)}
              className="h-10 w-full rounded-md border border-slate-300 px-3 text-center text-sm outline-none focus:border-[#10b981]"
            />
            {qtyError && <p className="text-xs font-medium text-red-600">{qtyError}</p>}
            <button
              type="submit"
              className={`h-10 w-full cursor-pointer rounded-md text-sm font-bold text-white ${
                qtyTarget.isPreorder
                  ? 'bg-[#8b5cf6] hover:bg-[#7c3aed]'
                  : 'bg-[#10b981] hover:bg-[#059669]'
              }`}
            >
              {qtyTarget.isPreorder ? 'Proceed to Payment' : 'Confirm'}
            </button>
          </form>
        </Modal>
      )}

      {checkoutMode && (
        <Modal
          title={
            checkoutMode === 'preorder'
              ? 'Advance Pre-Order Payment'
              : 'Secure Payment Gateway'
          }
          onClose={() => setCheckoutMode(null)}
        >
          <form onSubmit={handleConfirmPayment} className="space-y-4">
            <p
              className={`text-center text-2xl font-bold ${
                checkoutMode === 'preorder' ? 'text-[#8b5cf6]' : 'text-[#10b981]'
              }`}
            >
              Total Payable: Tk {checkoutTotal.toFixed(2)}
            </p>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#0f172a]">👤 Full Name:</label>
              <input
                type="text"
                value={user.name}
                readOnly
                className="h-9 w-full rounded-md border border-slate-300 bg-slate-100 px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#0f172a]">
                📞 Phone Number:
              </label>
              <input
                type="text"
                value={payPhone}
                onChange={(e) => setPayPhone(e.target.value)}
                placeholder="e.g. 017XXXXXXX"
                className="h-9 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-[#3b82f6]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#0f172a]">
                📍 Delivery Address:
              </label>
              <input
                type="text"
                value={payAddress}
                onChange={(e) => setPayAddress(e.target.value)}
                placeholder="House No, Road, Area, City"
                className="h-9 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-[#3b82f6]"
              />
            </div>
            <div>
              <span className="mb-1.5 block text-xs font-bold text-[#0f172a]">
                💳 Select Payment Method:
              </span>
              <div className="flex flex-wrap gap-3">
                {(['bKash', 'Nagad', 'Bank', 'Cash'] as const).map((m) => (
                  <label key={m} className="flex cursor-pointer items-center gap-1.5 text-sm">
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={payMethod === m}
                      onChange={() => setPayMethod(m)}
                      className="accent-[#3b82f6]"
                    />
                    {m}
                  </label>
                ))}
              </div>
            </div>
            {checkoutError && <p className="text-xs font-medium text-red-600">{checkoutError}</p>}
            <button
              type="submit"
              className={`h-11 w-full cursor-pointer rounded-md text-sm font-bold text-white ${
                checkoutMode === 'preorder'
                  ? 'bg-[#8b5cf6] hover:bg-[#7c3aed]'
                  : 'bg-[#10b981] hover:bg-[#059669]'
              }`}
            >
              {checkoutMode === 'preorder' ? 'Confirm Pre-Order 📅' : 'Confirm Payment 💳'}
            </button>
          </form>
        </Modal>
      )}

      {reviewOrder && (
        <Modal title="Rate Product" onClose={() => setReviewOrder(null)} maxWidth="max-w-sm">
          <form onSubmit={handleSubmitReview} className="space-y-3">
            <p className="text-center text-base font-bold text-[#0f172a]">Rate Your Experience</p>
            <select
              value={reviewStars}
              onChange={(e) => setReviewStars(Number(e.target.value))}
              className="h-9 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-[#10b981]"
            >
              <option value={5}>⭐⭐⭐⭐⭐ 5 - Excellent</option>
              <option value={4}>⭐⭐⭐⭐ 4 - Good</option>
              <option value={3}>⭐⭐⭐ 3 - Average</option>
              <option value={2}>⭐⭐ 2 - Poor</option>
            </select>
            <input
              type="text"
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Write your review here..."
              className="h-9 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-[#10b981]"
            />
            <button
              type="submit"
              className="h-10 w-full cursor-pointer rounded-md bg-[#10b981] text-sm font-bold text-white hover:bg-[#059669]"
            >
              Submit Review
            </button>
          </form>
        </Modal>
      )}

      {deleteOrderTarget && (
        <Modal
          title="Confirm Delete"
          onClose={() => setDeleteOrderTarget(null)}
          maxWidth="max-w-xs"
        >
          <p className="mb-4 text-sm text-[#475569]">
            Are you sure you want to delete this order history?
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteOrderTarget(null)}
              className="cursor-pointer rounded-md bg-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDeleteOrder}
              className="cursor-pointer rounded-md bg-[#ef4444] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#dc2626]"
            >
              Delete
            </button>
          </div>
        </Modal>
      )}

      {showAlerts && (
        <Modal title="🔔 Notifications" onClose={() => setShowAlerts(false)}>
          <div className="max-h-80 space-y-3 overflow-y-auto">
            {alerts.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#64748b]">No new alerts.</p>
            ) : (
              alerts.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-lg border border-slate-200 px-3 py-2 text-sm ${
                    n.is_read ? 'text-[#64748b]' : 'bg-sky-50/70 font-semibold text-[#0f172a]'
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
        <Modal title="💬 Live Chat with Farmer" onClose={() => setShowChat(false)}>
          <div className="mb-3 max-h-72 space-y-2.5 overflow-y-auto rounded-lg border border-slate-200 bg-[#f8fafc] p-3">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`rounded-lg px-3 py-2 text-sm ${
                  m.from_role === 'Buyer' ? 'ml-6 bg-sky-100 text-sky-950' : 'mr-6 border border-slate-200 bg-white text-slate-900'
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
              placeholder="Type your message..."
              className="h-9 flex-1 rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-[#3b82f6]"
            />
            <button
              type="submit"
              className="cursor-pointer rounded-md bg-[#3b82f6] px-4 text-xs font-semibold text-white hover:bg-[#2563eb]"
            >
              Send
            </button>
          </form>
        </Modal>
      )}

      {showSetPin && (
        <Modal title="Set PIN" onClose={() => setShowSetPin(false)} maxWidth="max-w-xs">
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
    </div>
  );
}

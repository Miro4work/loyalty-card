(function () {
  const TARGET_STAMPS = 5;
  const STORAGE_KEY = "shawarma_loyalty_shared_v1";

  const SUPABASE_URL = "https://qsjdqdbgqfugglpvquhb.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_151OX5kpiiR5Zbz_HZ_jUA_wcrvSz44";

  const MENU_ITEMS = [
    { id: 1, name: "سندويش شاورما دجاج عربي", category: "شاورما", price: 25000, image: "https://images.unsplash.com/photo-1529006557810-274b9b2fc783?auto=format&fit=crop&w=600&q=75" },
    { id: 2, name: "وجبة شاورما دجاج سوبر", category: "شاورما", price: 45000, image: "https://images.unsplash.com/photo-1561651823-34feb02250e4?auto=format&fit=crop&w=600&q=75" },
    { id: 3, name: "سندويش شاورما لحمة", category: "شاورما", price: 35000, image: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=600&q=75" },
    { id: 4, name: "وجبة شاورما عربي دبل", category: "شاورما", price: 60000, image: "https://images.unsplash.com/photo-1644364935906-792b2245a2c0?auto=format&fit=crop&w=600&q=75" },
    { id: 5, name: "سندويش شاورما صمون بالجبنة", category: "شاورما", price: 32000, image: "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=600&q=75" },
    { id: 6, name: "سندويش كريسبي دجاج", category: "غربي", price: 38000, image: "https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?auto=format&fit=crop&w=600&q=75" },
    { id: 7, name: "وجبة كريسبي 5 قطع", category: "غربي", price: 58000, image: "https://images.unsplash.com/photo-1562967914-608f82629710?auto=format&fit=crop&w=600&q=75" },
    { id: 8, name: "سندويش زنجر حار", category: "غربي", price: 40000, image: "https://images.unsplash.com/photo-1606755962773-d324e0a13086?auto=format&fit=crop&w=600&q=75" },
    { id: 9, name: "برغر لحم كلاسيك", category: "غربي", price: 42000, image: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=75" },
    { id: 10, name: "تشيز برغر دبل", category: "غربي", price: 55000, image: "https://images.unsplash.com/photo-1553979459-d2229ba7433b?auto=format&fit=crop&w=600&q=75" },
    { id: 11, name: "سندويش فاهيتا دجاج", category: "غربي", price: 44000, image: "https://images.unsplash.com/photo-1599974579688-8dbdd335c77f?auto=format&fit=crop&w=600&q=75" },
    { id: 12, name: "سندويش فرانسيسكو", category: "غربي", price: 42000, image: "https://images.unsplash.com/photo-1539252554453-80ab65ce3586?auto=format&fit=crop&w=600&q=75" },
    { id: 13, name: "صحن بطاطا مقلية بالجبنة", category: "مقبلات ومشروبات", price: 22000, image: "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=600&q=75" },
    { id: 14, name: "أصابع موزاريلا (6 قطع)", category: "مقبلات ومشروبات", price: 28000, image: "https://images.unsplash.com/photo-1531749668029-2db88e4276c7?auto=format&fit=crop&w=600&q=75" },
    { id: 15, name: "مشروب غازي / عيران", category: "مقبلات ومشروبات", price: 10000, image: "https://images.unsplash.com/photo-1581006852262-e4307cf6283a?auto=format&fit=crop&w=600&q=75" }
  ];

  const DEFAULT_STATE = { customers: {}, orders: [] };
  let memoryState = loadLocalState();

  function isCloudEnabled() {
    return (
      SUPABASE_URL.startsWith("https://") &&
      SUPABASE_ANON_KEY &&
      !SUPABASE_ANON_KEY.includes("YOUR_SUPABASE_ANON_KEY")
    );
  }

  function loadLocalState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? { ...DEFAULT_STATE, ...JSON.parse(raw) } : { ...DEFAULT_STATE };
    } catch {
      return { ...DEFAULT_STATE };
    }
  }

  function saveLocalState(state) {
    memoryState = state;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function loadState() {
    return memoryState;
  }

  function getTodayPrefix() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}${m}${day}`;
  }

  function getLocalDateStr(iso) {
    const d = iso ? new Date(iso) : new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function generateDailyOrderCode(existingOrders) {
    const prefix = getTodayPrefix();
    const todayStr = getLocalDateStr();
    const todayOrders = (existingOrders || []).filter(o => getLocalDateStr(o.createdAt) === todayStr);
    let maxNum = 0;
    for (const o of todayOrders) {
      const match = String(o.code || "").match(/^(\d{8})-(\d+)$/);
      if (match && match[1] === prefix) {
        const n = parseInt(match[2], 10);
        if (n > maxNum) maxNum = n;
      }
    }
    const nextNum = Math.max(maxNum + 1, todayOrders.length + 1);
    return `${prefix}-${nextNum}`;
  }

  async function sbRequest(path, options = {}) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      ...options,
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        "Content-Type": "application/json",
        ...(options.headers || {})
      }
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(errText || `Supabase error ${res.status}`);
    }
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  async function syncFromCloud() {
    if (!isCloudEnabled()) return memoryState;
    const [custRows, orderRows] = await Promise.all([
      sbRequest("customers?select=*"),
      sbRequest("orders?select=*&order=created_at.desc")
    ]);

    const customers = {};
    for (const r of custRows || []) {
      customers[r.key] = {
        name: r.name,
        phone: r.phone || "",
        stamps: Number(r.stamps) || 0,
        rewardsRedeemed: Number(r.rewards_redeemed) || 0,
        createdAt: r.created_at || ""
      };
    }

    const orders = (orderRows || []).map(r => ({
      code: r.code,
      customerKey: r.customer_key,
      customerName: r.customer_name,
      customerPhone: r.customer_phone || "",
      items: Array.isArray(r.items) ? r.items : [],
      total: Number(r.total) || 0,
      time: r.order_time,
      createdAt: r.created_at || new Date().toISOString(),
      status: r.status,
      isGift: Boolean(r.is_gift)
    }));

    const next = { customers, orders };
    saveLocalState(next);
    return next;
  }

  function fmtPrice(num) {
    return Number(num).toLocaleString("en-US") + " ل.س";
  }

  function makeCustomerKey(name, phone) {
    return (phone ? phone.trim() : name.trim().toLowerCase()).replace(/\s+/g, "_");
  }

  async function registerCustomer(name, phone) {
    const cleanName = name.trim();
    const cleanPhone = (phone || "").trim();
    const key = makeCustomerKey(cleanName, cleanPhone);

    if (isCloudEnabled()) {
      await syncFromCloud();
      const cloudExisting = loadLocalState().customers[key];
      if (!cloudExisting) {
        await sbRequest("customers", {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify([{
            key,
            name: cleanName,
            phone: cleanPhone,
            stamps: 0,
            rewards_redeemed: 0,
            updated_at: new Date().toISOString()
          }])
        });
        await syncFromCloud();
      }
      const updated = loadLocalState().customers[key];
      return { key, record: updated || { name: cleanName, phone: cleanPhone, stamps: 0, rewardsRedeemed: 0, createdAt: new Date().toISOString() } };
    }

    const state = loadLocalState();
    const record = state.customers[key] || { name: cleanName, phone: cleanPhone, stamps: 0, rewardsRedeemed: 0, createdAt: new Date().toISOString() };
    state.customers[key] = record;
    saveLocalState(state);
    return { key, record };
  }

  async function createOrder(customerKey, cartItems) {
    if (isCloudEnabled()) await syncFromCloud();
    const state = loadLocalState();
    const cust = state.customers[customerKey];
    if (!cust || !Array.isArray(cartItems) || cartItems.length === 0) return null;

    const items = cartItems.map(c => {
      const m = MENU_ITEMS.find(x => x.id === c.id);
      return { name: m.name, qty: c.qty, price: m.price, subtotal: m.price * c.qty };
    });
    const total = items.reduce((s, i) => s + i.subtotal, 0);
    const isGift = (cust.stamps || 0) >= TARGET_STAMPS;
    const code = generateDailyOrderCode(state.orders);
    const time = new Date().toLocaleTimeString("ar-SY", { hour: "2-digit", minute: "2-digit" });
    const createdAt = new Date().toISOString();

    const order = {
      code,
      customerKey,
      customerName: cust.name,
      customerPhone: cust.phone || "",
      items,
      total,
      time,
      createdAt,
      status: "pending",
      isGift
    };

    if (isCloudEnabled()) {
      await sbRequest("orders", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify([{
          code: order.code,
          customer_key: order.customerKey,
          customer_name: order.customerName,
          customer_phone: order.customerPhone,
          items: order.items,
          total: order.total,
          order_time: order.time,
          status: "pending",
          is_gift: order.isGift
        }])
      });
      await syncFromCloud();
      return order;
    }

    state.orders.unshift(order);
    saveLocalState(state);
    return order;
  }

  async function cancelOrderByCustomer(rawCode, customerKey) {
    const code = (rawCode || "").trim();
    if (!code) return { ok: false, message: "لا يوجد طلب للإلغاء." };
    if (isCloudEnabled()) {
      const res = await sbRequest("rpc/cancel_order_customer", {
        method: "POST",
        body: JSON.stringify({ p_code: code, p_customer_key: customerKey })
      });
      await syncFromCloud();
      return res || { ok: false, message: "تعذر إلغاء الطلب." };
    }
    const state = loadLocalState();
    const order = state.orders.find(o => o.code === code && o.customerKey === customerKey);
    if (!order || order.status !== "pending") return { ok: false, message: "لا يمكن إلغاء هذا الطلب." };
    order.status = "cancelled";
    saveLocalState(state);
    return { ok: true, message: `تم إلغاء الطلب ${code}` };
  }

  async function cancelOrderByCashier(rawCode, pin) {
    const code = (rawCode || "").trim();
    if (!code) return { ok: false, message: "رقم الطلب غير صالح." };
    if (isCloudEnabled()) {
      const res = await sbRequest("rpc/cancel_order_secure", {
        method: "POST",
        body: JSON.stringify({ p_code: code, p_pin: String(pin || "") })
      });
      await syncFromCloud();
      return res || { ok: false, message: "تعذر إلغاء الطلب." };
    }
    const state = loadLocalState();
    const order = state.orders.find(o => o.code === code);
    if (!order) return { ok: false, message: "الطلب غير موجود." };
    order.status = "cancelled";
    saveLocalState(state);
    return { ok: true, message: `تم إلغاء الطلب ${code}` };
  }

  async function confirmOrder(rawCode, pin) {
    const code = (rawCode || "").trim();
    if (!code) return { ok: false, message: "أدخل رقم الطلب أولاً." };

    if (isCloudEnabled()) {
      const res = await sbRequest("rpc/confirm_order_secure", {
        method: "POST",
        body: JSON.stringify({ p_code: code, p_pin: String(pin || "") })
      });
      await syncFromCloud();
      return res || { ok: false, message: "فشل تثبيت الطلب" };
    }

    const state = loadLocalState();
    const order = state.orders.find(o => o.code === code);
    if (!order) return { ok: false, message: "رقم الطلب غير موجود!" };
    order.status = "confirmed";
    const cust = state.customers[order.customerKey];
    if (cust) {
      if (order.isGift) { cust.stamps = 0; cust.rewardsRedeemed = (cust.rewardsRedeemed || 0) + 1; }
      else { cust.stamps = Math.min(TARGET_STAMPS, (cust.stamps || 0) + 1); }
    }
    saveLocalState(state);
    return { ok: true, message: `تم تثبيت الطلب ${order.code} ✓` };
  }

  async function redeemReward(customerKey, pin) {
    if (isCloudEnabled()) {
      const res = await sbRequest("rpc/redeem_reward_secure", {
        method: "POST",
        body: JSON.stringify({ p_customer_key: customerKey, p_pin: String(pin || "") })
      });
      await syncFromCloud();
      return res || { ok: false, message: "فشل الاستبدال" };
    }
    return { ok: true, message: "تم الاستبدال" };
  }

  function subscribeOrdersRealtime(onChange) {
    if (!isCloudEnabled() || typeof WebSocket === "undefined") return () => {};
    const wsUrl = SUPABASE_URL.replace(/^https:\/\//, "wss://") +
      `/realtime/v1/websocket?apikey=${encodeURIComponent(SUPABASE_ANON_KEY)}&vsn=1.0.0`;

    let ws, hbTimer, reconnectTimer, closed = false;
    const connect = () => {
      if (closed) return;
      ws = new WebSocket(wsUrl);
      ws.onopen = () => {
        ws.send(JSON.stringify({
          topic: "realtime:public:orders",
          event: "phx_join",
          payload: { config: { broadcast: { self: false }, presence: { key: "" } } },
          ref: "1"
        }));
        hbTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ topic: "phoenix", event: "heartbeat", payload: {}, ref: "hb" }));
          }
        }, 25000);
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.event === "postgres_changes" || msg.event === "INSERT" || msg.event === "UPDATE") {
            onChange(msg);
          }
        } catch {}
      };
      ws.onclose = () => {
        clearInterval(hbTimer);
        if (!closed) reconnectTimer = setTimeout(connect, 2000);
      };
    };
    connect();
    return () => { closed = true; clearTimeout(hbTimer); clearTimeout(reconnectTimer); if (ws) ws.close(); };
  }

  window.LoyaltyCore = {
    TARGET_STAMPS,
    MENU_ITEMS,
    isCloudEnabled,
    loadState,
    syncFromCloud,
    fmtPrice,
    getLocalDateStr,
    registerCustomer,
    createOrder,
    cancelOrderByCustomer,
    cancelOrderByCashier,
    confirmOrder,
    redeemReward,
    subscribeOrdersRealtime
  };
})();

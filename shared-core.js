(function () {
  const TARGET_STAMPS = 5;
  const STORAGE_KEY = "shawarma_loyalty_shared_v1";

  const SUPABASE_URL = "https://qsjdqdbgqfugglpvquhb.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_151OX5kpiiR5Zbz_HZ_jUA_wcrvSz44";

  const MENU_ITEMS = [
    { id: 1, name: "سندويش شاورما دجاج عربي", category: "شاورما", price: 25000 },
    { id: 2, name: "وجبة شاورما دجاج سوبر", category: "شاورما", price: 45000 },
    { id: 3, name: "سندويش شاورما لحمة", category: "شاورما", price: 35000 },
    { id: 4, name: "وجبة شاورما عربي دبل", category: "شاورما", price: 60000 },
    { id: 5, name: "سندويش شاورما صمون بالجبنة", category: "شاورما", price: 32000 },
    { id: 6, name: "سندويش كريسبي دجاج", category: "غربي", price: 38000 },
    { id: 7, name: "وجبة كريسبي 5 قطع", category: "غربي", price: 58000 },
    { id: 8, name: "سندويش زنجر حار", category: "غربي", price: 40000 },
    { id: 9, name: "برغر لحم كلاسيك", category: "غربي", price: 42000 },
    { id: 10, name: "تشيز برغر دبل", category: "غربي", price: 55000 },
    { id: 11, name: "سندويش فاهيتا دجاج", category: "غربي", price: 44000 },
    { id: 12, name: "سندويش فرانسيسكو", category: "غربي", price: 42000 },
    { id: 13, name: "صحن بطاطا مقلية بالجبنة", category: "مقبلات ومشروبات", price: 22000 },
    { id: 14, name: "أصابع موزاريلا (6 قطع)", category: "مقبلات ومشروبات", price: 28000 },
    { id: 15, name: "مشروب غازي / عيران", category: "مقبلات ومشروبات", price: 10000 }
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
        rewardsRedeemed: Number(r.rewards_redeemed) || 0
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
      status: r.status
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

  function generateOrderCode() {
    const num = Math.floor(1000 + Math.random() * 9000);
    return `SHW-${num}`;
  }

  async function registerCustomer(name, phone) {
    const cleanName = name.trim();
    const cleanPhone = (phone || "").trim();
    const key = makeCustomerKey(cleanName, cleanPhone);
    const state = loadLocalState();
    const existing = state.customers[key];

    const record = {
      name: cleanName,
      phone: cleanPhone || (existing ? existing.phone : ""),
      stamps: existing ? existing.stamps : 0,
      rewardsRedeemed: existing ? existing.rewardsRedeemed : 0
    };

    if (isCloudEnabled()) {
      await sbRequest("customers?on_conflict=key", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=representation" },
        body: JSON.stringify([{
          key,
          name: record.name,
          phone: record.phone,
          stamps: record.stamps,
          rewards_redeemed: record.rewardsRedeemed,
          updated_at: new Date().toISOString()
        }])
      });
      await syncFromCloud();
      const updated = loadLocalState();
      return { key, record: updated.customers[key] || record };
    }

    state.customers[key] = record;
    saveLocalState(state);
    return { key, record };
  }

  async function createOrder(customerKey, cartItems) {
    const state = loadLocalState();
    const cust = state.customers[customerKey];
    if (!cust || !Array.isArray(cartItems) || cartItems.length === 0) return null;

    const items = cartItems.map(c => {
      const m = MENU_ITEMS.find(x => x.id === c.id);
      return { name: m.name, qty: c.qty, price: m.price, subtotal: m.price * c.qty };
    });
    const total = items.reduce((s, i) => s + i.subtotal, 0);
    const code = generateOrderCode();
    const time = new Date().toLocaleTimeString("ar-SY", { hour: "2-digit", minute: "2-digit" });

    const order = {
      code,
      customerKey,
      customerName: cust.name,
      customerPhone: cust.phone || "",
      items,
      total,
      time,
      status: "pending"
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
          status: order.status
        }])
      });
      await syncFromCloud();
      return order;
    }

    state.orders.unshift(order);
    saveLocalState(state);
    return order;
  }

  async function confirmOrder(rawCode) {
    const code = (rawCode || "").trim().toUpperCase();
    if (!code) return { ok: false, message: "أدخل رقم الطلب أولاً." };

    if (isCloudEnabled()) await syncFromCloud();
    const state = loadLocalState();
    const order = state.orders.find(o => o.code.toUpperCase() === code);
    if (!order) return { ok: false, message: "رقم الطلب غير موجود!" };
    if (order.status === "confirmed") {
      return { ok: false, message: `الطلب ${order.code} مؤكد مسبقاً.` };
    }

    const cust = state.customers[order.customerKey];
    const nextStamps = cust ? Math.min(TARGET_STAMPS, (cust.stamps || 0) + 1) : 0;

    if (isCloudEnabled()) {
      await sbRequest(`orders?code=eq.${encodeURIComponent(order.code)}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "confirmed" })
      });
      if (cust) {
        await sbRequest(`customers?key=eq.${encodeURIComponent(order.customerKey)}`, {
          method: "PATCH",
          body: JSON.stringify({ stamps: nextStamps, updated_at: new Date().toISOString() })
        });
      }
      await syncFromCloud();
      return { ok: true, message: `تم تثبيت الطلب ${order.code} ✓`, order: { ...order, status: "confirmed" }, customer: cust };
    }

    order.status = "confirmed";
    if (cust) cust.stamps = nextStamps;
    saveLocalState(state);
    return { ok: true, message: `تم تثبيت الطلب ${order.code} ✓`, order, customer: cust };
  }

  async function redeemReward(customerKey) {
    if (isCloudEnabled()) await syncFromCloud();
    const state = loadLocalState();
    const cust = state.customers[customerKey];
    if (!cust || cust.stamps < TARGET_STAMPS) {
      return { ok: false, message: "الزبون لم يكمل 5 أختام بعد." };
    }

    const nextRewards = (cust.rewardsRedeemed || 0) + 1;
    if (isCloudEnabled()) {
      await sbRequest(`customers?key=eq.${encodeURIComponent(customerKey)}`, {
        method: "PATCH",
        body: JSON.stringify({
          stamps: 0,
          rewards_redeemed: nextRewards,
          updated_at: new Date().toISOString()
        })
      });
      await syncFromCloud();
      return { ok: true, message: "تم استبدال الوجبة المجانية ✓", customer: { ...cust, stamps: 0, rewardsRedeemed: nextRewards } };
    }

    cust.stamps = 0;
    cust.rewardsRedeemed = nextRewards;
    saveLocalState(state);
    return { ok: true, message: "تم استبدال الوجبة المجانية ✓", customer: cust };
  }

  function subscribeOrdersRealtime(onChange) {
    if (!isCloudEnabled() || typeof WebSocket === "undefined") return () => {};
    const wsUrl = SUPABASE_URL.replace(/^https:\/\//, "wss://") +
      `/realtime/v1/websocket?apikey=${encodeURIComponent(SUPABASE_ANON_KEY)}&vsn=1.0.0`;

    let ws;
    let hbTimer;
    let reconnectTimer;
    let closed = false;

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
    return () => {
      closed = true;
      clearTimeout(hbTimer);
      clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  }

  window.LoyaltyCore = {
    TARGET_STAMPS,
    MENU_ITEMS,
    isCloudEnabled,
    loadState,
    syncFromCloud,
    fmtPrice,
    registerCustomer,
    createOrder,
    confirmOrder,
    redeemReward,
    subscribeOrdersRealtime
  };
})();
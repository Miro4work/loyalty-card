(function () {
  const TARGET_STAMPS = 5;
  const STORAGE_KEY = "shawarma_loyalty_shared_v1";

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

  const DEFAULT_STATE = {
    customers: {},
    orders: []
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? { ...DEFAULT_STATE, ...JSON.parse(raw) } : { ...DEFAULT_STATE };
    } catch {
      return { ...DEFAULT_STATE };
    }
  }

  function saveState(state) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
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

  function registerCustomer(name, phone) {
    const state = loadState();
    const cleanName = name.trim();
    const cleanPhone = (phone || "").trim();
    const key = makeCustomerKey(cleanName, cleanPhone);
    if (!state.customers[key]) {
      state.customers[key] = { name: cleanName, phone: cleanPhone, stamps: 0, rewardsRedeemed: 0 };
    } else {
      state.customers[key].name = cleanName;
      if (cleanPhone) state.customers[key].phone = cleanPhone;
    }
    saveState(state);
    return { key, record: state.customers[key] };
  }

  function createOrder(customerKey, cartItems) {
    const state = loadState();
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

    state.orders.unshift(order);
    saveState(state);
    return order;
  }

  function confirmOrder(rawCode) {
    const code = (rawCode || "").trim().toUpperCase();
    if (!code) return { ok: false, message: "أدخل رقم الطلب أولاً." };

    const state = loadState();
    const order = state.orders.find(o => o.code.toUpperCase() === code);
    if (!order) return { ok: false, message: "رقم الطلب غير موجود!" };
    if (order.status === "confirmed") {
      return { ok: false, message: `الطلب ${order.code} مؤكد مسبقاً.` };
    }

    order.status = "confirmed";
    const cust = state.customers[order.customerKey];
    if (cust && cust.stamps < TARGET_STAMPS) {
      cust.stamps += 1;
    }
    saveState(state);
    return { ok: true, order, customer: cust };
  }

  function redeemReward(customerKey) {
    const state = loadState();
    const cust = state.customers[customerKey];
    if (!cust || cust.stamps < TARGET_STAMPS) {
      return { ok: false, message: "الزبون لم يكمل 5 أختام بعد." };
    }
    cust.stamps = 0;
    cust.rewardsRedeemed += 1;
    saveState(state);
    return { ok: true, customer: cust };
  }

  function exportStateJSON() {
    return JSON.stringify(loadState(), null, 2);
  }

  function importStateJSON(jsonText) {
    const parsed = JSON.parse(jsonText);
    const normalized = {
      customers: parsed && typeof parsed.customers === "object" ? parsed.customers : {},
      orders: Array.isArray(parsed && parsed.orders) ? parsed.orders : []
    };
    saveState(normalized);
  }

  window.LoyaltyCore = {
    TARGET_STAMPS,
    MENU_ITEMS,
    loadState,
    saveState,
    fmtPrice,
    registerCustomer,
    createOrder,
    confirmOrder,
    redeemReward,
    exportStateJSON,
    importStateJSON
  };
})();
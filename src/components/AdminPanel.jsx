import { useEffect, useState } from "react";
import catalogJson from "../data/catalog.json";

// Ganti PIN admin langsung di sini kapan saja
const ADMIN_PIN = "2026";

const INITIAL_PROVIDERS = catalogJson.providers;
const CATALOG_STORAGE_KEY = "jasdorin_catalog_v1";
const ORDERS_STORAGE_KEY = "jasdorin_orders_v1";

const formatRupiah = (num) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(num || 0);

const STATUS_OPTIONS = [
  "Menunggu Bayar",
  "Sedang Dipesan",
  "Selesai",
  "Dibatalkan",
];

function loadInitialProviders() {
  try {
    const saved = localStorage.getItem(CATALOG_STORAGE_KEY);
    if (!saved) return INITIAL_PROVIDERS;
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : INITIAL_PROVIDERS;
  } catch {
    return INITIAL_PROVIDERS;
  }
}

function loadInitialOrders() {
  try {
    const saved = localStorage.getItem(ORDERS_STORAGE_KEY);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function AdminPanel({ theme, onToggleTheme, onBackToCustomer }) {
  const [unlocked, setUnlocked] = useState(false);;
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState("");

  const [activeTab, setActiveTab] = useState("menus");
  const [providers, setProviders] = useState(loadInitialProviders);
  const [orders, setOrders] = useState(loadInitialOrders);
  const [selectedProviderId, setSelectedProviderId] = useState(
    () => loadInitialProviders()[0]?.id || ""
  );

  const [newMenuName, setNewMenuName] = useState("");
  const [newMenuCategory, setNewMenuCategory] = useState("Kopi Susu");
  const [newMenuPrice, setNewMenuPrice] = useState("");
  const [newMenuNormalPrice, setNewMenuNormalPrice] = useState("");
  const [savedNotice, setSavedNotice] = useState("");

  useEffect(() => {
    localStorage.setItem(CATALOG_STORAGE_KEY, JSON.stringify(providers));
  }, [providers]);

  useEffect(() => {
    localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
  }, [orders]);

  const showNotice = (msg) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(""), 2500);
  };

  const handleUnlock = (e) => {
    e.preventDefault();
    if (pinInput.trim() === ADMIN_PIN) {
      setUnlocked(true);
      setPinError("");
      setPinInput("");
    } else {
      setPinError("PIN salah.");
    }
  };

  const currentProvider =
    providers.find((p) => p.id === selectedProviderId) || providers[0];

  const handleMenuFieldChange = (menuId, field, value) => {
    setProviders((prev) =>
      prev.map((prov) => {
        if (prov.id !== currentProvider?.id) return prov;
        return {
          ...prov,
          menus: prov.menus.map((m) =>
            m.id === menuId ? { ...m, [field]: value } : m
          ),
        };
      })
    );
    showNotice("Tersimpan");
  };

  const handleDeleteMenu = (menuId) => {
    setProviders((prev) =>
      prev.map((prov) => {
        if (prov.id !== currentProvider?.id) return prov;
        return {
          ...prov,
          menus: prov.menus.filter((m) => m.id !== menuId),
        };
      })
    );
    showNotice("Menu dihapus");
  };

  const handleAddMenu = (e) => {
    e.preventDefault();
    const priceNum = Number(newMenuPrice);
    const normalNum = Number(newMenuNormalPrice) || priceNum;
    if (!newMenuName.trim() || !priceNum || !currentProvider) return;

    const prefix = currentProvider.initial?.toLowerCase() || "mn";
    const created = {
      id: `${prefix}-${Date.now().toString().slice(-5)}`,
      name: newMenuName.trim(),
      category: newMenuCategory.trim() || "Menu Baru",
      price: priceNum,
      normalPrice: normalNum,
      available: true,
    };

    setProviders((prev) =>
      prev.map((prov) =>
        prov.id === currentProvider.id
          ? { ...prov, menus: [created, ...prov.menus] }
          : prov
      )
    );

    setNewMenuName("");
    setNewMenuPrice("");
    setNewMenuNormalPrice("");
    showNotice("Menu baru ditambahkan");
  };

  const handleCopyCatalogJson = async () => {
    const payload = JSON.stringify(
      { variantOptions: catalogJson.variantOptions, providers },
      null,
      2
    );
    try {
      await navigator.clipboard.writeText(payload);
      showNotice("JSON disalin! Bisa di-paste ke src/data/catalog.json");
    } catch {
      showNotice("Gagal menyalin otomatis");
    }
  };

  const handleResetCatalog = () => {
    setProviders(INITIAL_PROVIDERS);
    localStorage.setItem(CATALOG_STORAGE_KEY, JSON.stringify(INITIAL_PROVIDERS));
    showNotice("Katalog di-reset ke catalog.json");
  };

  const handleOrderStatusChange = (orderId, nextStatus) => {
    setOrders((prev) =>
      prev.map((ord) =>
        ord.orderId === orderId ? { ...ord, status: nextStatus } : ord
      )
    );
    showNotice(`Status #${orderId} -> ${nextStatus}`);
  };

  const totalOmzet = orders
    .filter((o) => o.status !== "Dibatalkan")
    .reduce((sum, o) => sum + (o.finalAmount || 0), 0);

  return (
    <div className="op-root" data-theme={theme}>
      <div className="op-shell">
        <header className="op-header">
          <div className="op-top-bar">
            <div>
              <h1>Panel Admin — Jasdorin</h1>
              <p className="op-muted" style={{ marginBottom: 8 }}>
                Kelola harga promo, stok menu, dan pantau order masuk
              </p>
            </div>
            <div className="op-header-actions">
              <button
                type="button"
                onClick={onToggleTheme}
                className="op-btn-theme"
              >
                {theme === "dark" ? "Mode Terang" : "Mode Gelap"}
              </button>
              <button
                type="button"
                onClick={onBackToCustomer}
                className="op-btn-pick"
              >
                Web Pelanggan
              </button>
            </div>
          </div>
        </header>

        {!unlocked ? (
          <form className="op-admin-card" onSubmit={handleUnlock}>
            <h2 style={{ marginTop: 0 }}>Masuk Panel Admin</h2>
            <p className="op-muted">Masukkan PIN admin untuk membuka panel.</p>
            <label className="op-label" htmlFor="admin-pin">
              PIN Admin
            </label>
            <input
              id="admin-pin"
              type="password"
              className="op-input"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Masukkan PIN"
              required
            />
            {pinError && <p className="op-err">{pinError}</p>}
            <button type="submit" className="op-submit">
              Buka Panel Admin
            </button>
          </form>
        ) : (
          <div>
            <div className="op-admin-stats">
              <div className="op-stat-box">
                <span className="op-muted" style={{ fontSize: 12 }}>
                  Total Order Tercatat
                </span>
                <div style={{ fontSize: 20, fontWeight: 800, marginTop: 4 }}>
                  {orders.length} Order
                </div>
              </div>
              <div className="op-stat-box">
                <span className="op-muted" style={{ fontSize: 12 }}>
                  Total Tagihan (Non-Batal)
                </span>
                <div
                  style={{
                    fontSize: 20,
                    fontWeight: 800,
                    marginTop: 4,
                    color: "#3ddc6b",
                  }}
                >
                  {formatRupiah(totalOmzet)}
                </div>
              </div>
            </div>

            <div className="op-admin-tabs">
              <button
                type="button"
                className={`op-chip ${activeTab === "menus" ? "active" : ""}`}
                onClick={() => setActiveTab("menus")}
              >
                Kelola Menu & Harga
              </button>
              <button
                type="button"
                className={`op-chip ${activeTab === "orders" ? "active" : ""}`}
                onClick={() => setActiveTab("orders")}
              >
                Order Masuk ({orders.length})
              </button>
              {savedNotice && (
                <span className="op-ok" style={{ fontSize: 12, fontWeight: 700 }}>
                  {savedNotice}
                </span>
              )}
            </div>

            {activeTab === "menus" ? (
              <div>
                <div className="op-brand-tabs">
                  {providers.map((prov) => (
                    <button
                      key={prov.id}
                      type="button"
                      onClick={() => setSelectedProviderId(prov.id)}
                      className="op-brand-btn"
                      style={
                        prov.id === currentProvider?.id
                          ? {
                              background: `linear-gradient(135deg, ${prov.theme.from}, ${prov.theme.to})`,
                              color: prov.theme.ink,
                              borderColor: "transparent",
                            }
                          : undefined
                      }
                    >
                      {prov.name} ({prov.menus?.length || 0})
                    </button>
                  ))}
                </div>

                <form className="op-admin-card" onSubmit={handleAddMenu}>
                  <h3 style={{ marginTop: 0 }}>
                    Tambah Menu di {currentProvider?.name}
                  </h3>
                  <div className="op-admin-form-grid">
                    <div>
                      <label className="op-label">Nama Menu *</label>
                      <input
                        type="text"
                        required
                        className="op-input"
                        value={newMenuName}
                        onChange={(e) => setNewMenuName(e.target.value)}
                        placeholder="Contoh: Kopi Susu Aren"
                      />
                    </div>
                    <div>
                      <label className="op-label">Kategori</label>
                      <input
                        type="text"
                        className="op-input"
                        value={newMenuCategory}
                        onChange={(e) => setNewMenuCategory(e.target.value)}
                        placeholder="Kopi Susu"
                      />
                    </div>
                    <div>
                      <label className="op-label">Harga Jual Promo (Rp) *</label>
                      <input
                        type="number"
                        required
                        min="1000"
                        className="op-input"
                        value={newMenuPrice}
                        onChange={(e) => setNewMenuPrice(e.target.value)}
                        placeholder="16500"
                      />
                    </div>
                    <div>
                      <label className="op-label">Harga Normal / Coret (Rp)</label>
                      <input
                        type="number"
                        min="0"
                        className="op-input"
                        value={newMenuNormalPrice}
                        onChange={(e) => setNewMenuNormalPrice(e.target.value)}
                        placeholder="22000"
                      />
                    </div>
                  </div>
                  <button type="submit" className="op-submit">
                    + Simpan Menu Baru
                  </button>
                </form>

                <div className="op-menu-list">
                  {currentProvider?.menus?.map((menu) => (
                    <div key={menu.id} className="op-admin-menu-row">
                      <div>
                        <span className="op-muted" style={{ fontSize: 11 }}>
                          {menu.category}
                        </span>
                        <div style={{ fontWeight: 700, fontSize: 15 }}>
                          {menu.name}
                        </div>
                      </div>

                      <div className="op-admin-edit-controls">
                        <label className="op-mini-field">
                          <span>Harga Jual</span>
                          <input
                            type="number"
                            className="op-input op-mini-input"
                            value={menu.price}
                            onChange={(e) =>
                              handleMenuFieldChange(
                                menu.id,
                                "price",
                                Number(e.target.value) || 0
                              )
                            }
                          />
                        </label>

                        <label className="op-mini-field">
                          <span>Harga Coret</span>
                          <input
                            type="number"
                            className="op-input op-mini-input"
                            value={menu.normalPrice || ""}
                            onChange={(e) =>
                              handleMenuFieldChange(
                                menu.id,
                                "normalPrice",
                                Number(e.target.value) || 0
                              )
                            }
                          />
                        </label>

                        <button
                          type="button"
                          className={`op-chip ${menu.available ? "active" : ""}`}
                          onClick={() =>
                            handleMenuFieldChange(
                              menu.id,
                              "available",
                              !menu.available
                            )
                          }
                        >
                          {menu.available ? "Ready" : "Sold Out"}
                        </button>

                        <button
                          type="button"
                          className="op-chip"
                          onClick={() => handleDeleteMenu(menu.id)}
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div
                  style={{
                    marginTop: 20,
                    display: "flex",
                    justifyContent: "flex-end",
                    gap: 8,
                    flexWrap: "wrap",
                  }}
                >
                  <button
                    type="button"
                    className="op-chip"
                    onClick={handleCopyCatalogJson}
                  >
                    Salin JSON Katalog
                  </button>
                  <button
                    type="button"
                    className="op-chip"
                    onClick={handleResetCatalog}
                  >
                    Reset ke catalog.json
                  </button>
                </div>
              </div>
            ) : (
              <div className="op-menu-list">
                {orders.length === 0 ? (
                  <div className="op-empty-state">
                    <p className="op-muted">
                      Belum ada order yang masuk di browser ini.
                    </p>
                  </div>
                ) : (
                  orders.map((ord) => (
                    <div key={ord.orderId} className="op-admin-card">
                      <div
                        className="op-row"
                        style={{ borderTop: 0, paddingTop: 0 }}
                      >
                        <div>
                          <strong>#{ord.orderId}</strong> • {ord.customerName}
                          <div className="op-muted" style={{ fontSize: 12 }}>
                            {ord.providerName} — {ord.outletName || "-"} (
                            {ord.orderType})
                          </div>
                        </div>
                        <select
                          className="op-select"
                          style={{ width: "auto", marginTop: 0 }}
                          value={ord.status || "Menunggu Bayar"}
                          onChange={(e) =>
                            handleOrderStatusChange(ord.orderId, e.target.value)
                          }
                        >
                          {STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div style={{ fontSize: 13, marginTop: 8 }}>
                        {ord.items?.map((it, idx) => (
                          <div key={idx}>
                            • {it.qty}x {it.name} ({it.size}) — {it.sugar},{" "}
                            {it.ice}
                            {it.note ? ` [${it.note}]` : ""}
                          </div>
                        ))}
                      </div>

                      <div
                        className="op-row"
                        style={{ marginTop: 10, paddingBottom: 0 }}
                      >
                        <span className="op-muted" style={{ fontSize: 12 }}>
                          Kode unik: +{ord.uniqueCode}
                        </span>
                        <strong style={{ color: "#3ddc6b" }}>
                          {formatRupiah(ord.finalAmount)}
                        </strong>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
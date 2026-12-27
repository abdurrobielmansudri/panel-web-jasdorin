import { useEffect, useMemo, useState } from "react";
import catalogJson from "../data/catalog.json";
import { fetchCatalogFromSheet } from "../data/sheetCatalog";
import AdminPanel from "./AdminPanel";
import logoJasdorin from "../assets/brand/logo-jasdorin.png";
import logoJasdorinWhite from "../assets/brand/logo-jasdorin-white.png";

const INITIAL_PROVIDERS = catalogJson.providers;
const VARIANT_OPTIONS = catalogJson.variantOptions;
const CATALOG_STORAGE_KEY = "jasdorin_catalog_v1";
const ORDERS_STORAGE_KEY = "jasdorin_orders_v1";
const ADMIN_WA = "62895339361899";

const formatRupiah = (num) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(num || 0);

function buildWaUrl(message) {
  return `https://wa.me/${ADMIN_WA}?text=${encodeURIComponent(message)}`;
}

function loadProvidersFromStorage() {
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

function getDiscountPercent(price, normalPrice) {
  if (!normalPrice || normalPrice <= price) return null;
  return Math.round(((normalPrice - price) / normalPrice) * 100);
}

export default function OrderPanel() {
  const [theme, setTheme] = useState(
    () => localStorage.getItem("jasdorin_theme") || "light"
  );
  const [isAdminView, setIsAdminView] = useState(false);

  const [providers, setProviders] = useState(loadProvidersFromStorage);
  const [selectedProviderId, setSelectedProviderId] = useState(null);
  const currentProvider =
    providers.find((p) => p.id === selectedProviderId) || null;

  const [selectedOutletId, setSelectedOutletId] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("Semua");
  const [sortBy, setSortBy] = useState("price-asc");
  const [activeMenu, setActiveMenu] = useState(null);
  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);

  const [customerName, setCustomerName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [orderType, setOrderType] = useState("Pick-up");
  const [invoice, setInvoice] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    localStorage.setItem("jasdorin_theme", theme);
  }, [theme]);

  useEffect(() => {
    if (window.location.hash === "#admin") {
      window.history.replaceState(null, "", window.location.pathname);
    }
    const onHashChange = () => {
      setIsAdminView(window.location.hash === "#admin");
      setProviders(loadProvidersFromStorage());
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    let active = true;
    const baseCatalog = {
      ...catalogJson,
      providers: loadProvidersFromStorage(),
    };

    fetchCatalogFromSheet(baseCatalog)
      .then((merged) => {
        if (!active || !Array.isArray(merged?.providers)) return;
        setProviders(merged.providers);
      })
      .catch((err) => {
        console.warn("Fallback ke katalog lokal/storage:", err);
      });

    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(() => {
    const menus = currentProvider?.menus || [];
    const unique = Array.from(
      new Set(menus.map((m) => m.category).filter(Boolean))
    );
    return ["Semua", ...unique];
  }, [currentProvider]);

  const filteredMenus = useMemo(() => {
    const menus = currentProvider?.menus || [];
    const q = searchQuery.trim().toLowerCase();

    const list = menus.filter((m) => {
      const matchCat =
        activeCategory === "Semua" || m.category === activeCategory;
      const matchQuery =
        !q ||
        m.name.toLowerCase().includes(q) ||
        (m.category && m.category.toLowerCase().includes(q));
      return matchCat && matchQuery;
    });

    if (sortBy === "price-asc") {
      return [...list].sort((a, b) => (a.price || 0) - (b.price || 0));
    }
    if (sortBy === "price-desc") {
      return [...list].sort((a, b) => (b.price || 0) - (a.price || 0));
    }
    if (sortBy === "discount") {
      return [...list].sort(
        (a, b) =>
          (getDiscountPercent(b.price, b.normalPrice) || 0) -
          (getDiscountPercent(a.price, a.normalPrice) || 0)
      );
    }
    return list;
  }, [currentProvider, searchQuery, activeCategory, sortBy]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  if (isAdminView) {
    return (
      <AdminPanel
        theme={theme}
        onToggleTheme={toggleTheme}
        onBackToCustomer={() => {
          window.location.hash = "";
          setIsAdminView(false);
          setProviders(loadProvidersFromStorage());
        }}
      />
    );
  }

  const handleOpenProvider = (provider) => {
    setSelectedProviderId(provider.id);
    setSelectedOutletId(provider.outlets?.[0]?.id || "");
    setSearchQuery("");
    setActiveCategory("Semua");
    setSortBy("price-asc");
    setCart([]);
  };

  const handleBackToBrands = () => {
    setSelectedProviderId(null);
    setSearchQuery("");
    setActiveCategory("Semua");
    setCart([]);
  };

  const handleAddToCart = (item) => {
    setCart((prev) => [...prev, item]);
    setActiveMenu(null);
  };

  const handleRemoveItem = (cartItemId) => {
    setCart((prev) => prev.filter((item) => item.cartItemId !== cartItemId));
  };

  const totalItems = cart.reduce((acc, item) => acc + item.qty, 0);
  const subtotal = cart.reduce((acc, item) => acc + item.price * item.qty, 0);

  const handleCheckout = (e) => {
    e.preventDefault();
    if (!customerName.trim() || cart.length === 0 || !currentProvider) return;
    setSubmitting(true);

    try {
      const outlet = currentProvider.outlets?.find(
        (o) => o.id === selectedOutletId
      );
      const uniqueCode = Math.floor(100 + Math.random() * 900);
      const createdOrder = {
        orderId: `ORD-${Date.now().toString().slice(-6)}`,
        providerId: currentProvider.id,
        providerName: currentProvider.name,
        outletId: outlet?.id || "",
        outletName: outlet?.name || "-",
        orderType,
        customerName: customerName.trim(),
        whatsapp: whatsapp.trim(),
        items: cart,
        subtotal,
        uniqueCode,
        finalAmount: subtotal + uniqueCode,
        status: "Menunggu QRIS via WA",
        createdAt: new Date().toISOString(),
      };

      try {
        const existing = JSON.parse(
          localStorage.getItem(ORDERS_STORAGE_KEY) || "[]"
        );
        const list = Array.isArray(existing) ? existing : [];
        localStorage.setItem(
          ORDERS_STORAGE_KEY,
          JSON.stringify([createdOrder, ...list])
        );
      } catch {
        // Abaikan jika storage penuh
      }

      setInvoice(createdOrder);
      setCart([]);
      setIsCartOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const generalWaLink = buildWaUrl(
    `Halo Admin Jasdorin, saya mau tanya / ada kendala order${
      currentProvider ? ` (${currentProvider.name})` : ""
    }.`
  );

  const buildOrderWaSummary = (inv) => {
    const itemLines = inv.items
      .map(
        (it, idx) =>
          `${idx + 1}. ${it.qty}x ${it.name} (${it.size}) - ${it.sugar}, ${
            it.ice
          }${it.note ? ` [${it.note}]` : ""}`
      )
      .join("\n");

    return [
      `Halo Admin Jasdorin, saya mau pesan & minta barcode QRIS:`,
      `Order ID: #${inv.orderId}`,
      `Brand & Outlet: ${inv.providerName} - ${inv.outletName}`,
      `Tipe: ${inv.orderType}`,
      `Nama Pemesan: ${inv.customerName}`,
      inv.whatsapp ? `No. WA Pemesan: ${inv.whatsapp}` : null,
      `Daftar Menu:\n${itemLines}`,
      `Total Bayar (incl. kode unik +${inv.uniqueCode}): ${formatRupiah(
        inv.finalAmount
      )}`,
      `Mohon kirimkan QRIS-nya di chat ini, setelah bayar bukti akan saya lampirkan.`,
    ]
      .filter(Boolean)
      .join("\n");
  };

  return (
    <div className="op-root" data-theme={theme}>
      <div className="op-shell op-shell-wide">
        <header className="op-header">
          <div className="op-top-bar">
            <div>
              <img
                src={theme === "dark" ? logoJasdorinWhite : logoJasdorin}
                alt="OTW Jasdorin by vin"
                className="op-brand-logo"
              />
              <p className="op-muted" style={{ marginTop: 8, marginBottom: 8 }}>
                {currentProvider
                  ? `Pilih outlet & menu ${currentProvider.name}, lalu minta QRIS lewat WA`
                  : "Pilih brand minuman di bawah untuk mulai memesan"}
              </p>
            </div>

            <div className="op-header-actions">
              <button
                type="button"
                onClick={toggleTheme}
                className="op-btn-theme"
              >
                {theme === "dark" ? "Mode Terang" : "Mode Gelap"}
              </button>
              <a
                href={generalWaLink}
                target="_blank"
                rel="noopener noreferrer"
                className="op-btn-wa"
              >
                WA Admin
              </a>
            </div>
          </div>
        </header>

        {invoice && (
          <section className="op-qris-box">
            <div className="op-row" style={{ borderTop: 0, paddingTop: 0 }}>
              <strong>Rekap Pesanan • #{invoice.orderId}</strong>
              <button
                type="button"
                className="op-chip"
                onClick={() => setInvoice(null)}
              >
                Tutup
              </button>
            </div>

            <p className="op-muted" style={{ marginBottom: 4 }}>
              Pemesan: <strong>{invoice.customerName}</strong> (
              {invoice.providerName} • {invoice.outletName} • {invoice.orderType})
            </p>

            <div className="op-qris-amount">
              {formatRupiah(invoice.finalAmount)}
            </div>
            <p className="op-muted" style={{ marginBottom: 8 }}>
              Nominal sudah termasuk kode unik +{invoice.uniqueCode}.
            </p>

            <div className="op-wa-qris-note">
              Barcode QRIS <strong>tidak ditampilkan di website</strong>. Klik
              tombol di bawah untuk mengirim rekap ke WhatsApp—admin akan
              mengirimkan QRIS langsung di chat.
            </div>

            <a
              href={buildWaUrl(buildOrderWaSummary(invoice))}
              target="_blank"
              rel="noopener noreferrer"
              className="op-submit"
              style={{
                display: "block",
                textAlign: "center",
                textDecoration: "none",
              }}
            >
              Kirim Rekap & Minta QRIS di WA
            </a>

            <a
              href={buildWaUrl(
                `Halo Admin Jasdorin, ada kendala pada Order #${invoice.orderId} (${invoice.customerName}). Mohon bantuannya.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="op-btn-wa-secondary"
            >
              Ada Kendala? Chat WA Admin (0895-3393-61899)
            </a>
          </section>
        )}

        {!currentProvider ? (
          <section className="op-brand-grid">
            {providers.map((prov) => (
              <button
                key={prov.id}
                type="button"
                onClick={() => handleOpenProvider(prov)}
                className="op-brand-hero-card"
                style={{
                  background: `linear-gradient(145deg, ${prov.theme.from}, ${prov.theme.to})`,
                  color: prov.theme.ink,
                }}
              >
                <div className="op-brand-hero-img-wrap">
                  <BrandHeroImage provider={prov} />
                </div>
                <div className="op-brand-hero-body">
                  <h2>{prov.name}</h2>
                  <p>{prov.tagline}</p>
                  <div className="op-brand-hero-cta">
                    <span>Lihat {prov.menus?.length || 0} Menu</span>
                    <span>→</span>
                  </div>
                </div>
              </button>
            ))}
          </section>
        ) : (
          <div>
            <div className="op-toolbar-top">
              <button
                type="button"
                onClick={handleBackToBrands}
                className="op-back-btn"
                style={{ marginBottom: 0 }}
              >
                ← Ganti Brand
              </button>

              <div className="op-sort-wrap">
                <label htmlFor="sort-select" className="op-sort-label">
                  Urutkan:
                </label>
                <select
                  id="sort-select"
                  className="op-sort-pill"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  <option value="price-asc">Termurah dulu ↑</option>
                  <option value="price-desc">Termahal dulu ↓</option>
                  <option value="discount">Diskon terbesar</option>
                </select>
              </div>
            </div>

            <div className="op-filter-row">
              <select
                id="outlet-select"
                className="op-select op-outlet-compact"
                value={selectedOutletId}
                onChange={(e) => setSelectedOutletId(e.target.value)}
              >
                {currentProvider.outlets?.map((outlet) => (
                  <option key={outlet.id} value={outlet.id}>
                    {outlet.name}
                  </option>
                ))}
              </select>

              <div className="op-search-box" style={{ marginTop: 0, flex: 1 }}>
                <input
                  type="search"
                  className="op-search-input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Cari menu ${currentProvider.name}...`}
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="op-search-clear"
                    onClick={() => setSearchQuery("")}
                  >
                    Hapus
                  </button>
                )}
              </div>
            </div>

            <div className="op-category-tabs" role="tablist">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={activeCategory === cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`op-cat-tab ${
                    activeCategory === cat ? "is-active" : ""
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {filteredMenus.length === 0 ? (
              <div className="op-empty-state">
                <p className="op-muted" style={{ marginBottom: 8 }}>
                  Menu tidak ditemukan di kategori {activeCategory}.
                </p>
                <button
                  type="button"
                  className="op-chip"
                  onClick={() => {
                    setSearchQuery("");
                    setActiveCategory("Semua");
                  }}
                >
                  Reset Filter
                </button>
              </div>
            ) : (
              <section className="op-catalog-grid">
                {filteredMenus.map((menu) => {
                  const disc = getDiscountPercent(menu.price, menu.normalPrice);
                  return (
                    <article
                      key={menu.id}
                      className={`op-product-card ${
                        !menu.available ? "is-soldout" : ""
                      }`}
                    >
                      <div className="op-product-thumb">
                        {disc && <span className="op-badge-new">-{disc}%</span>}
                        <MenuThumbImage
                          src={menu.image || currentProvider.coverImage}
                          alt={menu.name}
                          fallbackText={currentProvider.initial}
                        />
                      </div>

                      <div className="op-product-body">
                        <h3 className="op-product-name">{menu.name}</h3>
                        <div className="op-product-meta">
                          {menu.normalPrice && menu.normalPrice > menu.price && (
                            <span className="op-product-old">
                              {formatRupiah(menu.normalPrice)}
                            </span>
                          )}
                          <span className="op-product-price">
                            {formatRupiah(menu.price)}
                          </span>
                          {disc && (
                            <span className="op-disc-pill">-{disc}%</span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!menu.available}
                        onClick={() => setActiveMenu(menu)}
                        className="op-fab-add"
                        aria-label={`Pilih ${menu.name}`}
                      >
                        {menu.available ? "+" : "×"}
                      </button>
                    </article>
                  );
                })}
              </section>
            )}
          </div>
        )}

        <footer className="op-footer-admin-link">
          <div className="op-footer-brand">
            <strong>OTW Jasdorin</strong>
            <span className="op-muted">QRIS dikirim admin di chat WA</span>
          </div>

          <div className="op-footer-meta">
            <span className="op-footer-pill">{providers.length} Brand Tersedia</span>
            <span className="op-footer-pill">Kode Unik Otomatis</span>
          </div>

          <button
            type="button"
            className="op-chip"
            onClick={() => {
              window.location.hash = "#admin";
              setIsAdminView(true);
            }}
          >
            Panel Admin
          </button>
        </footer>
      </div>

      {totalItems > 0 && currentProvider && (
        <div className="op-cart-bar">
          <button
            type="button"
            className="op-cart-btn"
            onClick={() => setIsCartOpen(true)}
          >
            <span>
              {totalItems} item • Lihat Keranjang ({currentProvider.name})
            </span>
            <span>{formatRupiah(subtotal)}</span>
          </button>
        </div>
      )}

      {activeMenu && (
        <VariantModal
          menu={activeMenu}
          onClose={() => setActiveMenu(null)}
          onConfirm={handleAddToCart}
        />
      )}

      {isCartOpen && currentProvider && (
        <div className="op-overlay">
          <div className="op-dialog">
            <h3>Keranjang Pesanan</h3>
            <p className="op-muted">{currentProvider.name}</p>

            {cart.map((item) => (
              <div key={item.cartItemId} className="op-row">
                <div>
                  <div style={{ fontWeight: 700 }}>
                    {item.qty}x {item.name} ({item.size})
                  </div>
                  <div className="op-muted" style={{ margin: "2px 0" }}>
                    {item.sugar} • {item.ice}
                    {item.note ? ` • ${item.note}` : ""}
                  </div>
                  <div style={{ fontSize: 13 }}>
                    {formatRupiah(item.price * item.qty)}
                  </div>
                </div>
                <button
                  type="button"
                  className="op-chip"
                  onClick={() => handleRemoveItem(item.cartItemId)}
                >
                  Hapus
                </button>
              </div>
            ))}

            <form id="checkout-form" onSubmit={handleCheckout}>
              <label className="op-label">Tipe Pesanan</label>
              <div className="op-chip-group">
                {["Pick-up", "Delivery"].map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setOrderType(type)}
                    className={`op-chip ${orderType === type ? "active" : ""}`}
                  >
                    {type}
                  </button>
                ))}
              </div>

              <label className="op-label">Nama Pemesan *</label>
              <input
                type="text"
                required
                className="op-input"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Nama untuk antrean / cup"
              />

              <label className="op-label">No. WhatsApp (Opsional)</label>
              <input
                type="tel"
                className="op-input"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="08xxxxxxxxxx"
              />
            </form>

            <div className="op-row" style={{ marginTop: 12 }}>
              <span>Subtotal</span>
              <strong>{formatRupiah(subtotal)}</strong>
            </div>

            <button
              type="submit"
              form="checkout-form"
              disabled={submitting}
              className="op-submit"
            >
              {submitting ? "Memproses..." : "Buat Pesanan & Minta QRIS di WA"}
            </button>

            <a
              href={generalWaLink}
              target="_blank"
              rel="noopener noreferrer"
              className="op-btn-wa-secondary"
            >
              Ada Kendala? Chat WA Admin
            </a>

            <button
              type="button"
              className="op-close"
              onClick={() => setIsCartOpen(false)}
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function MenuThumbImage({ src, alt, fallbackText }) {
  const [failed, setFailed] = useState(false);
  if (failed || !src) {
    return <div className="op-product-fallback">{fallbackText}</div>;
  }
  return (
    <img
      src={src}
      alt={alt}
      className="op-product-img"
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

function BrandHeroImage({ provider }) {
  const [imgError, setImgError] = useState(false);

  if (imgError || !provider.coverImage) {
    return (
      <div style={{ fontSize: 36, fontWeight: 900, opacity: 0.85 }}>
        {provider.initial}
      </div>
    );
  }

  return (
    <img
      src={provider.coverImage}
      alt={provider.name}
      className="op-brand-hero-img"
      onError={() => setImgError(true)}
    />
  );
}

function VariantModal({ menu, onClose, onConfirm }) {
  const [size, setSize] = useState(VARIANT_OPTIONS.sizes[0]);
  const [sugar, setSugar] = useState(VARIANT_OPTIONS.sugars[0]);
  const [ice, setIce] = useState(VARIANT_OPTIONS.ices[0]);
  const [note, setNote] = useState("");
  const [qty, setQty] = useState(1);

  const unitPrice = menu.price + size.extraPrice;

  const handleSubmit = (e) => {
    e.preventDefault();
    onConfirm({
      cartItemId: `${menu.id}-${Date.now()}`,
      menuId: menu.id,
      name: menu.name,
      size: size.label,
      sugar,
      ice,
      note: note.trim(),
      price: unitPrice,
      qty,
    });
  };

  return (
    <div className="op-overlay">
      <form className="op-dialog" onSubmit={handleSubmit}>
        <h3>{menu.name}</h3>
        <p className="op-muted">Pilih ukuran, level gula, dan level es</p>

        <span className="op-label">Ukuran</span>
        <div className="op-chip-group">
          {VARIANT_OPTIONS.sizes.map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => setSize(opt)}
              className={`op-chip ${size.label === opt.label ? "active" : ""}`}
            >
              {opt.label}{" "}
              {opt.extraPrice > 0 ? `(+${formatRupiah(opt.extraPrice)})` : ""}
            </button>
          ))}
        </div>

        <span className="op-label">Level Gula</span>
        <div className="op-chip-group">
          {VARIANT_OPTIONS.sugars.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setSugar(opt)}
              className={`op-chip ${sugar === opt ? "active" : ""}`}
            >
              {opt}
            </button>
          ))}
        </div>

        <span className="op-label">Level Es</span>
        <div className="op-chip-group">
          {VARIANT_OPTIONS.ices.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setIce(opt)}
              className={`op-chip ${ice === opt ? "active" : ""}`}
            >
              {opt}
            </button>
          ))}
        </div>

        <label className="op-label">Catatan (Opsional)</label>
        <input
          type="text"
          className="op-input"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Contoh: pisah es"
        />

        <div className="op-row" style={{ marginTop: 12 }}>
          <span>Jumlah</span>
          <div className="op-stepper">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
            >
              -
            </button>
            <span>{qty}</span>
            <button type="button" onClick={() => setQty((q) => q + 1)}>
              +
            </button>
          </div>
        </div>

        <button type="submit" className="op-submit">
          Tambah • {formatRupiah(unitPrice * qty)}
        </button>
        <button type="button" className="op-close" onClick={onClose}>
          Batal
        </button>
      </form>
    </div>
  );
}
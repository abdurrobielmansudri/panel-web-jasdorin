function splitCsvLine(line) {
    const result = [];
    let current = "";
    let inQuotes = false;
  
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        result.push(current);
        current = "";
      } else {
        current += ch;
      }
    }
    result.push(current);
    return result;
  }
  
  function normalizeCsvUrl(rawUrl) {
    const cleaned = String(rawUrl || "").trim();
    if (!cleaned) return null;
  
    try {
      const parsed = new URL(cleaned);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        return null;
      }
      return parsed.toString();
    } catch {
      return null;
    }
  }
  
  export async function fetchCatalogFromSheet(baseCatalog) {
    const url = normalizeCsvUrl(import.meta.env.VITE_CATALOG_CSV_URL);
    if (!url) return baseCatalog;
  
    const res = await fetch(url, {
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`CSV fetch failed: ${res.status}`);
  
    const text = await res.text();
    const lines = text.split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) return baseCatalog;
  
    const headers = splitCsvLine(lines[0]).map((h) => h.trim());
    const idx = (name) => headers.indexOf(name);
    if (idx("providerId") === -1 || idx("menuId") === -1) {
      return baseCatalog;
    }
  
    const overrides = new Map();
    for (let i = 1; i < lines.length; i += 1) {
      const cols = splitCsvLine(lines[i]);
      const providerId = (cols[idx("providerId")] || "").trim();
      const menuId = (cols[idx("menuId")] || "").trim();
      if (!providerId || !menuId) continue;
  
      const rawPrice = Number((cols[idx("price")] || "").replace(/[^\d.-]/g, ""));
      const rawNormal = Number((cols[idx("normalPrice")] || "").replace(/[^\d.-]/g, ""));
      const rawAvail = (cols[idx("available")] || "").trim().toLowerCase();
      const rawName = (cols[idx("name")] || "").trim();
      const rawCategory = (cols[idx("category")] || "").trim();
      const rawImage = (cols[idx("image")] || "").trim();
  
      overrides.set(`${providerId}::${menuId}`, {
        name: rawName || undefined,
        category: rawCategory || undefined,
        price: Number.isFinite(rawPrice) && rawPrice > 0 ? rawPrice : undefined,
        normalPrice:
          Number.isFinite(rawNormal) && rawNormal > 0 ? rawNormal : undefined,
        available:
          rawAvail === "" ? undefined : rawAvail === "true" || rawAvail === "1",
        image: rawImage || undefined,
      });
    }
  
    return {
      ...baseCatalog,
      providers: (baseCatalog.providers || []).map((provider) => ({
        ...provider,
        menus: (provider.menus || []).map((menu) => {
          const patch = overrides.get(`${provider.id}::${menu.id}`);
          if (!patch) return menu;
          return {
            ...menu,
            ...(patch.name !== undefined ? { name: patch.name } : {}),
            ...(patch.category !== undefined ? { category: patch.category } : {}),
            ...(patch.price !== undefined ? { price: patch.price } : {}),
            ...(patch.normalPrice !== undefined
              ? { normalPrice: patch.normalPrice }
              : {}),
            ...(patch.available !== undefined
              ? { available: patch.available }
              : {}),
            ...(patch.image ? { image: patch.image } : {}),
          };
        }),
      })),
    };
  }
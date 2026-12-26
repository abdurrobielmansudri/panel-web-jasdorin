import fs from "fs";

const target = process.argv[2]; // kopken | fore | tomoro
const config = {
  kopken: {
    raw: "scripts/raw-kopken.json",
    folder: "kopken",
    prefix: "kk",
    match: (p) => /kenangan/i.test(p.id || "") || /kenangan/i.test(p.name || ""),
  },
  fore: {
    raw: "scripts/raw-fore.json",
    folder: "fore",
    prefix: "fr",
    match: (p) => /fore/i.test(p.id || "") || /fore/i.test(p.name || ""),
  },
  tomoro: {
    raw: "scripts/raw-tomoro.json",
    folder: "tomoro",
    prefix: "tm",
    match: (p) => /tomoro/i.test(p.id || "") || /tomoro/i.test(p.name || ""),
  },
};

const cfg = config[target];
if (!cfg) {
  console.error("Pakai: node scripts/sync-catalog.mjs <kopken|fore|tomoro>");
  process.exit(1);
}

const catPath = "src/data/catalog.json";
const cat = JSON.parse(fs.readFileSync(catPath, "utf8").replace(/^\uFEFF/, ""));
const prov = cat.providers.find(cfg.match);
if (!prov) throw new Error(`Provider ${target} tidak ditemukan`);

if (fs.existsSync(cfg.raw)) {
  const raw = JSON.parse(fs.readFileSync(cfg.raw, "utf8").replace(/^\uFEFF/, "").trim());
  prov.menus = raw.map((it, i) => {
    const price = Number(it.harga ?? it.price) || 0;
    const normalPrice = Number(it.normalPrice ?? price) || price;
    const file = String(it.foto ?? it.image ?? "")
      .replace(/^\/?images\/(menus\/)?(kopken|menus|fore|tomoro)\//i, "")
      .replace(/^foto\//i, "")
      .trim();

    return {
      id: `${cfg.prefix}-${String(i + 1).padStart(3, "0")}`,
      name: String(it.nama ?? it.name ?? "").trim(),
      category: String(it.kategori ?? it.category ?? "Lainnya").trim(),
      price,
      normalPrice,
      available: it.available ?? true,
      image: file ? `/images/menus/${cfg.folder}/${file}` : "",
    };
  });
} else {
  // Fallback tanpa raw-*.json: migrasi path image yang sudah ada di catalog.json
  prov.menus = (prov.menus || []).map((m) => {
    const file = String(m.image || "")
      .replace(/^\/?images\/(menus\/)?(kopken|menus|fore|tomoro)\//i, "")
      .replace(/^foto\//i, "")
      .trim();
    return {
      ...m,
      image: file ? `/images/menus/${cfg.folder}/${file}` : "",
    };
  });
}

fs.writeFileSync(catPath, JSON.stringify(cat, null, 2) + "\n", "utf8");
const missing = (prov.menus || []).filter((m) => !m.image || !fs.existsSync("public" + m.image));
console.log(`OK ${target}: ${prov.menus.length} items | Missing: ${missing.length}`);
if (missing.length) console.log(missing.slice(0, 10));

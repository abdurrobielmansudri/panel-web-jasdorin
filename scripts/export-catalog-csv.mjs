import fs from "fs";

const raw = fs.readFileSync("src/data/catalog.json", "utf8");
const data = JSON.parse(raw);

const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

const rows = [
  "providerId,menuId,name,category,price,normalPrice,available,image",
];

for (const provider of data.providers || []) {
  for (const menu of provider.menus || []) {
    rows.push(
      [
        provider.id,
        menu.id,
        menu.name,
        menu.category || "",
        menu.price ?? "",
        menu.normalPrice ?? "",
        menu.available !== false ? "true" : "false",
        "",
      ]
        .map(esc)
        .join(",")
    );
  }
}

fs.writeFileSync("jasdorin-menus-seed.csv", rows.join("\n"), "utf8");
console.log(`OK: ${rows.length - 1} menu -> jasdorin-menus-seed.csv`);
#!/usr/bin/env node
/**
 * @medusajs/dashboard yaması — sipariş listesi "Filtre Ekle"ye Ödeme durumu ve
 * Kargo durumu (Medusa v2'de yoruma alınmış). `npm run build` öncesi çalışır
 * (prebuild); tekrar çalıştırılırsa bir şey yapmaz.
 *
 * Sunucu tarafı: src/api/admin/orders/status-filter.ts (durum → id filtresi).
 * Medusa güncellenip kod değişirse build hata verir → yama elden geçirilmeli.
 */
import { readdirSync, readFileSync, writeFileSync } from "fs"
import { join } from "path"

const DIST = join(process.cwd(), "node_modules", "@medusajs", "dashboard", "dist")

const PAYMENT = [
  ["captured", "captured"],
  ["awaiting", "awaiting"],
  ["requires_action", "requiresAction"],
  ["not_paid", "notPaid"],
  ["authorized", "authorized"],
  ["partially_refunded", "partiallyRefunded"],
  ["refunded", "refunded"],
  ["canceled", "canceled"],
]
const FULFILLMENT = [
  ["not_fulfilled", "notFulfilled"],
  ["fulfilled", "fulfilled"],
  ["shipped", "shipped"],
  ["delivered", "delivered"],
  ["partially_fulfilled", "partiallyFulfilled"],
  ["partially_shipped", "partiallyShipped"],
  ["canceled", "canceled"],
]

const options = (list, ns) =>
  `[${list.map(([value, key]) => `{ value: "${value}", label: t("orders.${ns}.status.${key}") }`).join(", ")}]`

const PATCHES = [
  {
    name: "useOrderTableQuery",
    anchor: 'var useOrderTableQuery = (',
    replacements: [
      ['      // "payment_status",\n      // "fulfillment_status",', '      "payment_status",\n      "fulfillment_status",'],
      ["    // fulfillment_status,\n    // payment_status,", "    fulfillment_status,\n    payment_status,"],
      [
        '    // fulfillment_status: fulfillment_status?.split(","),\n    // payment_status: payment_status?.split(","),',
        '    fulfillment_status: fulfillment_status?.split(","),\n    payment_status: payment_status?.split(","),',
      ],
    ],
  },
  {
    name: "useOrderTableFilters",
    anchor: "var useOrderTableFilters = (",
    replacements: [
      [
        "    const dateFilters = [\n      { label: t(\"fields.createdAt\"), key: \"created_at\" },",
        `    filters.push({ key: "payment_status", label: "Ödeme durumu", type: "select", multiple: true, options: ${options(PAYMENT, "payment")} });\n` +
          `    filters.push({ key: "fulfillment_status", label: "Kargo durumu", type: "select", multiple: true, options: ${options(FULFILLMENT, "fulfillment")} });\n` +
          "    const dateFilters = [\n      { label: t(\"fields.createdAt\"), key: \"created_at\" },",
      ],
    ],
  },
]


// Siparişler kartının içinde, başlığın altında hep açık filtre çubuğu (URL parametrelerini yazar).
// Havale kapalı (2026-11-07): "Havale bekleyenler" ön ayarı yok; havale açılırsa
// ESCAY_PRESETS'e ["bank","Havale bekleyenler",["requires_action"],[]] geri eklenir.
const FILTER_BAR = `
var ESCAY_PAYMENT = ${JSON.stringify([["captured","Alındı"],["awaiting","Bekleniyor"],["requires_action","Havale onayı bekleniyor"],["not_paid","Ödenmedi"],["authorized","Yetkilendirildi"],["partially_refunded","Kısmen iade edildi"],["refunded","İade edildi"],["canceled","İptal edildi"]])};
var ESCAY_SHIPPING = ${JSON.stringify([["not_fulfilled","Gönderi yok"],["fulfilled","Kargoya verilecek"],["shipped","Kargoda"],["delivered","Teslim edildi"],["partially_fulfilled","Kısmen hazır"],["partially_shipped","Kısmen kargoda"],["canceled","İptal"]])};
var ESCAY_PRESETS = ${JSON.stringify([["to_ship","Kargolanacaklar",["captured"],["not_fulfilled","fulfilled"]],["in_transit","Kargoda",[],["shipped"]],["canceled","İptaller",["canceled"],[]]])};
var EscayOrderStatusFilters = () => {
  const [params, setParams] = useSearchParams();
  const read = (k) => (params.get(k) || "").split(",").filter(Boolean);
  const payment = read("payment_status");
  const shipping = read("fulfillment_status");
  const same = (a, b) => a.length === b.length && a.every((v) => b.includes(v));
  const active = payment.length > 0 || shipping.length > 0;
  const apply = (p, s) => setParams((prev) => {
    const out = new URLSearchParams(prev);
    [["payment_status", p], ["fulfillment_status", s]].forEach(([k, v]) => {
      if (!v) return;
      if (v.length) out.set(k, v.join(","));
      else out.delete(k);
    });
    out.delete("offset");
    return out;
  });
  const sel = (v) => v.length === 0 ? "any" : v.length === 1 ? v[0] : "multi";
  const select = (label, options, values, onChange, key) => jsx("div", { className: "w-56", children: jsxs(Select, {
    size: "small",
    value: sel(values),
    onValueChange: (v) => { if (v !== "multi") onChange(v === "any" ? [] : [v]); },
    children: [
      jsx(Select.Trigger, { children: jsx(Select.Value, {}) }),
      jsxs(Select.Content, { children: [
        jsx(Select.Item, { value: "any", children: label + ": tümü" }, "any"),
        values.length > 1 ? jsx(Select.Item, { value: "multi", children: label + ": birden çok" }, "multi") : null,
        ...options.map((o) => jsx(Select.Item, { value: o[0], children: label + ": " + o[1] }, o[0]))
      ] })
    ]
  }) }, key);
  return jsxs("div", { className: "flex flex-wrap items-center gap-2 px-6 py-3", children: [
    jsx(Button, { size: "small", variant: active ? "transparent" : "primary", onClick: () => apply([], []), children: "Tümü" }, "all"),
    ...ESCAY_PRESETS.map((p) => jsx(Button, { size: "small", variant: same(payment, p[2]) && same(shipping, p[3]) ? "primary" : "transparent", onClick: () => apply(p[2], p[3]), children: p[1] }, p[0])),
    select("Ödeme", ESCAY_PAYMENT, payment, (v) => apply(v, void 0), "pay"),
    select("Kargo", ESCAY_SHIPPING, shipping, (v) => apply(void 0, v), "ship"),
    active ? jsx(Button, { size: "small", variant: "transparent", onClick: () => apply([], []), children: "Temizle" }, "clear") : null
  ] });
};
`

PATCHES.push({
  name: "OrderListTable",
  anchor: "var OrderListTable = () => {",
  replacements: [
    ['import { Button, Container, Heading } from "@medusajs/ui";', 'import { Button, Container, Heading, Select } from "@medusajs/ui";'],
    ['import { Link, Outlet, useLocation } from "react-router-dom";', 'import { Link, Outlet, useLocation, useSearchParams } from "react-router-dom";'],
    ["var PAGE_SIZE = 20;\nvar OrderListTable = () => {", FILTER_BAR + "var PAGE_SIZE = 20;\nvar OrderListTable = () => {"],
    [
      '    ] }),\n    /* @__PURE__ */ jsx(\n      _DataTable,',
      '    ] }),\n    /* @__PURE__ */ jsx(EscayOrderStatusFilters, {}),\n    /* @__PURE__ */ jsx(\n      _DataTable,',
    ],
  ],
})

// Sipariş listesi: Müşteri sütununda e-posta yerine ad soyad (teslimat adresi,
// yoksa müşteri kaydı; e-posta üstüne gelince), yanında kısa "Ürünler" sütunu.
// Kalemler yalnız sipariş listesinde çekiliyor; müşteri detayındaki sipariş
// tablosu "customer" sütununu dışladığı için Ürünler de orada çıkmıyor.
PATCHES.push({
  name: "OrderListItemsFields",
  anchor: "var OrderListTable = () => {",
  replacements: [
    [
      '  "*shipping_address"\n];\nvar DEFAULT_FIELDS',
      '  "*shipping_address",\n  "items.id",\n  "items.product_title",\n  "items.title",\n  "items.variant_title",\n  "items.quantity"\n];\nvar DEFAULT_FIELDS',
    ],
  ],
})

const CUSTOMER_AND_ITEMS_COLUMNS = `...canReadCustomers ? [
        columnHelper.accessor("customer", {
          header: () => /* @__PURE__ */ jsx6(CustomerHeader, {}),
          cell: ({ getValue, row }) => {
            const customer = getValue();
            const address = row.original.shipping_address;
            const fullName = (a) => [a?.first_name, a?.last_name].filter(Boolean).join(" ").trim();
            const email = row.original.email || customer?.email || "";
            const name = fullName(address) || fullName(customer) || email;
            if (!name) return /* @__PURE__ */ jsx6("span", { className: "text-ui-fg-muted", children: "-" });
            return /* @__PURE__ */ jsx6("div", { className: "flex h-full w-full items-center", title: email, children: /* @__PURE__ */ jsx6("span", { className: "truncate", children: name }) });
          }
        })
      ] : [],
      ...exclude.includes("customer") ? [] : [
        columnHelper.display({
          id: "escay_items",
          header: () => /* @__PURE__ */ jsx6("div", { className: "flex h-full w-full items-center", children: /* @__PURE__ */ jsx6("span", { className: "truncate", children: "Ürünler" }) }),
          cell: ({ row }) => {
            const items = row.original.items ?? [];
            if (!items.length) return /* @__PURE__ */ jsx6("span", { className: "text-ui-fg-muted", children: "-" });
            const label = (i) => i.product_title || i.title || "Ürün";
            const qty = (i) => (i.quantity > 1 ? " ×" + i.quantity : "");
            const first = items[0];
            const short = label(first) + qty(first) + (items.length > 1 ? " +" + (items.length - 1) : "");
            const full = items.map((i) => label(i) + (i.variant_title ? " (" + i.variant_title + ")" : "") + qty(i)).join("\\n");
            return /* @__PURE__ */ jsx6("div", { className: "flex h-full w-full items-center", title: full, children: /* @__PURE__ */ jsx6("span", { className: "truncate", children: short }) });
          }
        })
      ],`

PATCHES.push({
  name: "OrderTableColumns",
  anchor: "var useOrderTableColumns = (props) => {",
  replacements: [
    [
      `...canReadCustomers ? [
        columnHelper.accessor("customer", {
          header: () => /* @__PURE__ */ jsx6(CustomerHeader, {}),
          cell: ({ getValue }) => {
            const customer = getValue();
            return /* @__PURE__ */ jsx6(CustomerCell, { customer });
          }
        })
      ] : [],`,
      CUSTOMER_AND_ITEMS_COLUMNS,
    ],
  ],
})

// Sipariş listesi: kargo denetimi sorun bulursa (kargoya verilmedi, teslim gecikti,
// gönderi açılmadı…) Kargo durumu hücresinde Medusa durumu yerine sorun yazar.
// Görünen satırlar tek istekte sorulur (GET /admin/escay-order-flags), 30 sn önbellek.
const ORDER_FLAGS = `
var escayFlagCache = new Map();
var escayFlagWaiting = new Set();
var escayFlagListeners = new Set();
var escayFlagTimer = null;
var escayFlagTtl = 30000;
var escayFlagFlush = () => {
  escayFlagTimer = null;
  const ids = [...escayFlagWaiting];
  escayFlagWaiting.clear();
  if (!ids.length) return;
  fetch("/admin/escay-order-flags?ids=" + encodeURIComponent(ids.join(",")), { credentials: "include" })
    .then((r) => r.ok ? r.json() : null)
    .then((body) => {
      if (!body) return;
      const at = Date.now();
      ids.forEach((id) => escayFlagCache.set(id, { at, flag: body.flags?.[id] ?? null }));
      escayFlagListeners.forEach((fn) => fn());
    })
    .catch(() => {});
};
var escayFlagRequest = (id) => {
  const hit = escayFlagCache.get(id);
  if (hit && Date.now() - hit.at < escayFlagTtl) return;
  escayFlagWaiting.add(id);
  if (!escayFlagTimer) escayFlagTimer = setTimeout(escayFlagFlush, 50);
};
var EscayFulfillmentCell = ({ orderId, status }) => {
  const [, rerender] = escayUseState(0);
  escayUseEffect(() => {
    const fn = () => rerender((n) => n + 1);
    escayFlagListeners.add(fn);
    if (orderId) escayFlagRequest(orderId);
    return () => { escayFlagListeners.delete(fn); };
  }, [orderId]);
  const flag = orderId ? escayFlagCache.get(orderId)?.flag : null;
  if (!flag) return /* @__PURE__ */ jsx6(FulfillmentStatusCell, { status });
  return /* @__PURE__ */ jsx6("div", { className: "flex h-full w-full items-center overflow-hidden", title: flag.detail, children: /* @__PURE__ */ jsx6(StatusCell, { color: flag.level === "error" ? "red" : "orange", children: /* @__PURE__ */ jsx6("span", { className: "truncate font-medium text-ui-fg-base", children: flag.label }) }) });
};
`

PATCHES.push({
  name: "OrderTableFlags",
  anchor: "var useOrderTableColumns = (props) => {",
  replacements: [
    ['import { useMemo } from "react";', 'import { useMemo, useEffect as escayUseEffect, useState as escayUseState } from "react";'],
    ["var columnHelper = createColumnHelper();", ORDER_FLAGS + "var columnHelper = createColumnHelper();"],
    [
      `        cell: ({ getValue }) => {
          const status = getValue();
          return /* @__PURE__ */ jsx6(FulfillmentStatusCell, { status });
        }`,
      `        cell: ({ getValue, row }) => {
          const status = getValue();
          return /* @__PURE__ */ jsx6(EscayFulfillmentCell, { orderId: row.original.id, status });
        }`,
    ],
  ],
})

// Envanter araması:yeni sonuç yüklenirken _DataTable iskelet gösterip arama
// kutusunu söküyor → yazarken odak kayboluyor. Önceki liste ekranda kalsın
// (Medusa'nın promosyon / API anahtarı listelerindeki gibi keepPreviousData).
PATCHES.push({
  name: "InventoryListTable",
  anchor: "var InventoryListTable = () => {",
  replacements: [
    [
      'import { jsx as jsx5, jsxs } from "react/jsx-runtime";\nvar PAGE_SIZE = 20;\nvar InventoryListTable = () => {',
      'import { jsx as jsx5, jsxs } from "react/jsx-runtime";\nimport { keepPreviousData as escayKeepPreviousData } from "@tanstack/react-query";\nvar PAGE_SIZE = 20;\nvar InventoryListTable = () => {',
    ],
    [
      "  } = useInventoryItems({\n    ...searchParams\n  });",
      "  } = useInventoryItems({\n    ...searchParams\n  }, { placeholderData: escayKeepPreviousData });",
    ],
  ],
})

// Sol menü: kayıtlı düzende yeri olmayan menü öğesi (sonradan eklenen sayfa,
// ör. Paraşüt) sıra 0 alıp aramanın hemen altına fırlıyordu. Yeni sayfalar
// sona eklensin; arama çubuğu (core:Searchbar) gibi menü dışı girişler 0'da kalır.
PATCHES.push({
  name: "LayoutUnorderedNavLast",
  anchor: "function buildDisplayEntries(raw, preference, validSections) {",
  replacements: [
    [
      "    const effectiveOrder = pref?.order ?? 0;\n    const hidden = pref?.hidden ?? false;",
      '    const effectiveOrder = pref?.order ?? (entry.widgetId.includes("nav:") ? 1e9 : 0);\n    const hidden = pref?.hidden ?? false;',
    ],
  ],
})

const files = readdirSync(DIST).filter((f) => f.endsWith(".mjs"))
for (const patch of PATCHES) {
  const file = files.find((f) => readFileSync(join(DIST, f), "utf8").includes(patch.anchor))
  if (!file) throw new Error(`[patch-dashboard] ${patch.name} bulunamadı — Medusa sürümü değişti mi?`)
  const path = join(DIST, file)
  // Eski işaretçi ("/* ... */ Ad") adı yorumun dışında çıplak kod bırakıyordu
  // → tanımsız adlarda ReferenceError. Yamalı dosyada kalmışsa düzelt.
  let source = readFileSync(path, "utf8")
  const mark = `/* order-status-filters: ${patch.name} */`
  const legacy = `/* order-status-filters */ ${patch.name}\n`
  if (source.includes(legacy)) {
    writeFileSync(path, source.replace(legacy, `${mark}\n`))
    console.log(`[patch-dashboard] ${patch.name} işaretçisi düzeltildi (${file})`)
    continue
  }
  if (source.includes(mark)) {
    console.log(`[patch-dashboard] ${patch.name} zaten yamalı (${file})`)
    continue
  }
  for (const [from, to] of patch.replacements) {
    if (!source.includes(from)) {
      throw new Error(`[patch-dashboard] ${patch.name}: beklenen kod yok (${file}) — Medusa sürümü değişti mi?`)
    }
    source = source.replace(from, to)
  }
  writeFileSync(path, `${mark}\n${source}`)
  console.log(`[patch-dashboard] ${patch.name} yamalandı (${file})`)
}

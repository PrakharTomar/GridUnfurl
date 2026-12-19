const products: [string, string, number][] = [
  ["Steel bottle", "Kitchen", 499], ["Cotton tote", "Bags", 299], ["Desk lamp", "Home", 1299],
  ["Notebook pack", "Stationery", 249], ["Ceramic mug", "Kitchen", 349], ["Backpack", "Bags", 1899],
];
const regions = ["North", "South", "East", "West", "north"];
const channels = ["Website", "Marketplace", "Store"];
const reps = ["Asha Rao", "Ravi Kumar", "Meera Iyer", "Arjun Singh"];

/** Synthetic, slightly messy sales orders: mixed date formats, ₹ text amounts, a lowercase region. */
export const sampleCsv = [
  "Order ID,Order Date,Customer,Region,Channel,Sales Rep,Product,Category,Qty,Amount (₹),Payment Status",
  ...Array.from({ length: 180 }, (_value, index) => {
    const [product, category, price] = products[(index * 7) % products.length];
    const qty = 1 + ((index * 5) % 6);
    const month = 1 + (index % 6);
    const day = 1 + ((index * 11) % 27);
    const date = index % 2 ? `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/2026` : `2026-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const amount = qty * price;
    return [
      `ORD-${10000 + index}`, date, `Customer ${1 + ((index * 13) % 60)}`, regions[index % 5], channels[(index * 3) % 3],
      reps[index % 4], product, category, qty, index % 3 ? amount : `"₹ ${amount.toLocaleString("en-IN")}"`, ["Paid", "Paid", "Pending", "Refunded"][index % 4],
    ].join(",");
  }),
].join("\r\n");

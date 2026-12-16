// Restaurant QR ordering system. Run with:  node server.js
const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");

const PORT = process.env.PORT || 3000;  // hosting sites choose the port
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123";
const TABLES = 5;
const DATA_FILE = path.join(__dirname, "orders.json");

// The menu from the Midnight Stories poster
const sections = {
  "Chai Corner": ["chai", [["Normal Milk Tea", 15], ["Special Masala Chai", 20], ["Ginger Tea", 20], ["Elaichi Tea", 20]]],
  "Cold Drinks": ["drink", [["Cold Coffee", 49], ["Chocolate Milkshake", 69], ["Vanilla Milkshake", 69], ["Fresh Lime Soda", 35]]],
  "Pizza": ["pizza", [["Classic Cheese Pizza", 79], ["Onion Pizza", 89], ["Tomato Pizza", 89], ["Corn Pizza", 99]]],
  "Burger Station": ["burger", [["Classic Veg Burger", 49], ["Aloo Tikki Burger", 59], ["Cheese Burger", 69], ["Paneer Burger", 89]]],
  "Dessert Corner": ["dessert", [["Chocolate Brownie", 49], ["Chocolate Pastry", 49], ["Chocolate Donut", 39], ["Vanilla Ice Cream", 39]]]
};
const combos = [["Chai + Veg Burger", 59, "chai", "burger"], ["Chai + Chocolate Donut", 49, "chai", "dessert"],
  ["Cold Coffee + Burger", 99, "drink", "burger"], ["Pizza + Cold Drink", 129, "pizza", "drink"]];

const MENU = [];
// If you add your own photo as public/images/item-5.jpg, it is used for item number 5
function picture(id, fallback) {
  const own = `item-${id}.jpg`;
  return "/images/" + (fs.existsSync(path.join(__dirname, "public", "images", own)) ? own : fallback + ".jpg");
}
for (const [category, [image, list]] of Object.entries(sections)) {
  for (const [name, price] of list) {
    const id = MENU.length + 1;
    MENU.push({ id, name, price, category, images: [picture(id, image)] });
  }
}
for (const [name, price, a, b] of combos) {
  MENU.push({ id: MENU.length + 1, name, price, category: "Combo Offers", images: [`/images/${a}.jpg`, `/images/${b}.jpg`] });
}

// Load old orders so they are not lost when the server restarts
let orders = fs.existsSync(DATA_FILE) ? JSON.parse(fs.readFileSync(DATA_FILE, "utf8")) : [];
const save = () => fs.writeFileSync(DATA_FILE, JSON.stringify(orders, null, 2));

// Find this laptop's Wi-Fi address, so phones can reach it
function getAddress() {
  if (process.env.RENDER_EXTERNAL_URL) return process.env.RENDER_EXTERNAL_URL;  // online address
  const found = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const net of list) {
      if (net.family === "IPv4" && !net.internal) found.push({ name, ip: net.address });
    }
  }
  const wifi = found.find((n) => /wi-?fi|wlan|^en0/i.test(n.name));
  const chosen = wifi || found[0];
  return `http://${chosen ? chosen.ip : "localhost"}:${PORT}`;
}

function sendJSON(res, code, data) {
  res.writeHead(code, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

function readBody(req, callback) {
  let body = "";
  req.on("data", (chunk) => {
    body += chunk;
    if (body.length > 10000) req.destroy();
  });
  req.on("end", () => {
    try { callback(JSON.parse(body) || {}); } catch { callback({}); }
  });
}

const PAGES = {
  "/": ["index.html", "text/html"],
  "/admin": ["admin.html", "text/html"],
  "/qr": ["qr.html", "text/html"],
  "/style.css": ["style.css", "text/css"]
};

http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  const route = url.pathname;
  const isAdmin = req.headers["x-password"] === ADMIN_PASSWORD;

  // Pages
  if (req.method === "GET" && PAGES[route]) {
    const [file, type] = PAGES[route];
    res.writeHead(200, { "Content-Type": type + "; charset=utf-8" });
    return res.end(fs.readFileSync(path.join(__dirname, "public", file)));
  }

  // Food pictures
  if (req.method === "GET" && /^\/images\/[\w-]+\.jpg$/.test(route)) {
    const file = path.join(__dirname, "public", route);
    if (fs.existsSync(file)) {
      res.writeHead(200, { "Content-Type": "image/jpeg" });
      return res.end(fs.readFileSync(file));
    }
  }

  if (req.method === "GET" && route === "/api/menu") return sendJSON(res, 200, MENU);
  if (req.method === "GET" && route === "/api/info") return sendJSON(res, 200, { address: getAddress(), tables: TABLES });

  // Customer places an order
  if (req.method === "POST" && route === "/api/order") {
    return readBody(req, ({ table, items }) => {
      if (!Number.isInteger(table) || table < 1 || table > TABLES || !Array.isArray(items) || !items.length) {
        return sendJSON(res, 400, { error: "Invalid order" });
      }
      const list = [];
      for (const entry of items) {
        const food = MENU.find((m) => m.id === entry?.id);
        if (!food || !Number.isInteger(entry.quantity) || entry.quantity < 1 || entry.quantity > 20) {
          return sendJSON(res, 400, { error: "Invalid item" });
        }
        list.push({ name: food.name, price: food.price, quantity: entry.quantity });
      }
      // The server calculates the total, so a customer cannot change prices
      const total = list.reduce((sum, i) => sum + i.price * i.quantity, 0);
      const order = { number: orders.length + 1, table, items: list, total, status: "New", createdAt: new Date().toISOString() };
      orders.push(order);
      save();
      sendJSON(res, 200, order);
    });
  }

  // Customer checks the status of one order
  if (req.method === "GET" && route === "/api/status") {
    const order = orders.find((o) => o.number === Number(url.searchParams.get("number")));
    return order ? sendJSON(res, 200, { status: order.status }) : sendJSON(res, 404, { error: "Not found" });
  }

  // Admin only
  if (route === "/api/orders") {
    if (!isAdmin) return sendJSON(res, 401, { error: "Wrong password" });
    if (req.method === "GET") return sendJSON(res, 200, orders);
    if (req.method === "POST") {
      return readBody(req, ({ number, status }) => {
        const order = orders.find((o) => o.number === number);
        if (!order || !["Preparing", "Served"].includes(status)) return sendJSON(res, 400, { error: "Invalid" });
        order.status = status;
        if (status === "Served") order.servedAt = new Date().toISOString();
        save();
        sendJSON(res, 200, order);
      });
    }
  }

  sendJSON(res, 404, { error: "Page not found" });
}).listen(PORT, "0.0.0.0", () => {
  console.log("Server is running!");
  console.log(`QR codes : http://localhost:${PORT}/qr`);
  console.log(`Admin    : http://localhost:${PORT}/admin   (password: ${ADMIN_PASSWORD})`);
  console.log(`Phones   : ${getAddress()}/?table=1`);
});

MIDNIGHT STORIES - QR ORDERING SYSTEM

SETUP (only once)
1. Install Node.js (LTS version) from https://nodejs.org
2. Unzip this folder.
3. Open VS Code > File > Open Folder > choose "midnight-stories"
   (you must see server.js in the left panel).

RUN
4. VS Code > Terminal > New Terminal, then type:   node server.js
5. If Windows Firewall asks, click Allow (tick Private and Public).
6. On the laptop open:
      http://localhost:3000/qr      (QR codes for 5 tables)
      http://localhost:3000/admin   (password: admin123)

TEST AS CUSTOMER
7. Connect phone and laptop to the SAME Wi-Fi (or turn on your phone's
   hotspot and connect the laptop to it).
8. Scan a table QR with the phone camera, add items, Place Order.
9. The order appears on the admin page. Click Accept, then Served.
   The phone shows the new status.

No phone? Open http://localhost:3000/?table=1 on the laptop.
Stop the server: click the terminal and press Ctrl + C.

PROBLEMS
- "node is not recognized": install Node.js, then close and reopen VS Code.
- Phone cannot open the page: use your phone hotspot, allow the firewall,
  then restart the server and refresh the QR page.
- QR codes are blank: the QR page needs internet.

OWN PHOTOS (optional)
Save a photo as public/images/item-1.jpg (1 = first item on the menu,
2 = second, and so on), then restart the server.
Fonts and QR codes need internet.

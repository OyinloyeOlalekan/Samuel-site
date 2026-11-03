# Demo guide: learn how the whole system works

Run it on your computer. Nothing is sent anywhere.

    python3 demo_server.py

Then open http://localhost:8000 (the website) and http://localhost:8000/admin (the admin).
Use PORT=8123 python3 demo_server.py if 8000 is busy. Stop with Ctrl+C.
Python 3 only. If you have Pillow installed, uploaded photos are resized to 2000 px.
The demo works on a copy of the data in demo/data. To reset it, stop the server and delete the demo/data, demo/store and demo/site folders.

## What to try, in order

1. **Newsletter.** On the home page fill the Newsletter Signup form. Admin > Subscribers shows it. "Download CSV" is what you would import into an email tool.
2. **Contact form.** Send a message on the Contact page. Admin > Messages shows it.
3. **Buy a work.** Works page > open Hadassah (or any work with a price) > Buy this work. Fill the mock checkout and pay. The card box is fake and nothing is charged.
4. **Orders.** Admin > Orders shows the order. Press "Mark work as sold": the site rebuilds and the work shows a Sold label with no Buy button. (In the real site Samuel does this by hand, see below.)
5. **Add, edit and delete a work.** Admin > Works. "+ Add work" with a photo, price and description. Click a row to edit. Delete asks twice. After each save refresh the website tab.
6. **Add a page.** Admin > Pages > "+ Add page", for example Press. Tick "Show in the menu" and it appears in the top menu and the mobile menu. Untick it and the page exists but is only reachable by its address (like shipping.html).

## What each part is in the real project

| In the demo | In the real site |
|---|---|
| Admin screen (/admin) | Pages CMS (pagescms.org), same fields, defined in `.pages.yml` |
| Save and rebuild | Pages CMS commits to GitHub, Cloudflare Pages runs `python3 build.py` and publishes (about 1 to 2 minutes) |
| demo/data/*.json | data/*.json in the GitHub repository |
| Subscribers tab and POST /api/subscribe | The newsletter form posts to Kit (or Brevo, EmailOctopus). Subscribers live in that tool |
| Messages tab and POST /api/contact | Web3Forms emails each message to Samuel (set `web3forms_key` in data/contact.json) |
| Mock checkout box | A Paystack payment link pasted into the work's "Payment link" field. The button then opens Paystack's checkout |
| Orders tab | Paystack dashboard and its emails to Samuel |
| Mark work as sold button | Samuel changes Status to Sold in the CMS |

## What the demo does not cover

- There is no login on /admin. It only listens on your own computer. The real CMS uses GitHub login.
- Real hosting, domain and the email tool are not tested here. Follow README.md for those, and try it with a test GitHub repo and a free Cloudflare account before the client delivery.
- The newsletter form on the live site is still wired to the demo. Connecting it to Kit or Brevo is one of the delivery steps (use the form embed or form action URL from that tool).
- The mock checkout is for learning only. Real payments go through Paystack.

## Where the code is

- `build.py` turns data/*.json into the website. The new part is `data/pages.json` and the `EXTRA` pages section.
- `common.js` has the forms, the lightbox, and `checkout()` (the mock checkout, active only when the demo server built the site).
- `demo_server.py` is the demo backend. `demo/admin.html` is the admin screen.
- `.pages.yml` is the real CMS configuration (now includes Pages).


## SEO in the demo
- Open any painting from the Works page and choose "Open this work on its own page". That page has its own title, description and structured data. View the page source to see them.
- After you add a work in the admin, it gets its own page and an entry in `sitemap.xml` on the next build, without extra steps.
- `dist/sitemap.xml`, `robots.txt` and `404.html` are made on every build.

# Samuel Ume website: project files

This folder is the whole website. You edit the content in the CMS, a build script turns it into the pages, and the host publishes them.

## How it fits together

- `data/` holds all the content (works, biography, contact details). Pages CMS edits these files.
- `img/` holds the artwork photos. New uploads from the CMS land here.
- `build.py` makes the website pages into a folder called `dist/`. It needs only Python 3, nothing to install.
- `.pages.yml` tells Pages CMS what Samuel can edit.
- The site has three layouts for Samuel to choose from: Original (`original.css`, `original.js`), Gallery (`style.css`, `gallery.js`, at the site root) and Salon (`salon.css` is a layer added on top of `style.css`, `salon.js`). `common.js` is shared by all three. build.py writes Gallery to the root and the other two to `original/` and `salon/`.

## One-time setup (about 30 minutes)

1. **GitHub.** Create a GitHub account for the project (or use yours), make a new private repository, and upload everything in this folder to it.
2. **Hosting (Cloudflare Pages).**
   - Cloudflare dashboard, Workers & Pages, Create, Pages, Connect to Git, choose the repository.
   - Framework preset: None. Build command: `pip install pillow && CLEAN_URLS=1 python3 build.py`. Build output directory: `dist`.
   - Save and deploy. The site goes live at a `*.pages.dev` address. Every time the repository changes, it rebuilds by itself in about a minute.
   - If the build fails with a Python error, add an environment variable `PYTHON_VERSION` set to `3.12`.
3. **Domain.** Register the domain at Cloudflare (Domain Registration, Register Domains), in Samuel's own account. Then in the Pages project, Custom domains, add it. Cloudflare sets up the DNS itself.
4. **CMS (Pages CMS).**
   - Go to pagescms.org and sign in with GitHub.
   - Install the Pages CMS GitHub app on the repository when asked, and open the project.
   - Samuel then sees "Works", "Biography and artist statement", "Home page scrolling notices" and "Contact details and social links". Saving a change commits it to GitHub and the site rebuilds.
5. **Contact form (Web3Forms).**
   - Get a free access key at web3forms.com using the email that should receive messages.
   - Paste the key into "Contact details and social links" in the CMS ("Web3Forms access key").
6. **Payments (Paystack).**
   - Samuel opens a Paystack account in his own name (ID verification needed).
   - For each artwork he wants to sell, he creates a payment link or payment page in his Paystack dashboard, and pastes the link into that work's "Payment link" box in the CMS, with the price.
   - The artwork page then shows "Buy this work". If a price is set but no link, it shows "Enquire to buy" and opens WhatsApp with a ready message. If the status is Sold, no button shows.

## Adding a new artwork (what Samuel does)

CMS, Works, Add an entry. Fill in the title, upload the photo, size, medium, year, status, price, payment link and description. Save. The artwork appears on the Works page after the rebuild.

## Things to know

- The Works page shows the first 26 works, with the rest behind "More Works". Change `i >= 26` in `build.py` to show more.
- Uploaded photos should be JPGs, no larger than about 2000 px on the long side, so pages stay fast.
- The newsletter form is still a demo. Connect it to the newsletter service's own signup form once the service is chosen.
- The home slideshow, the CV photos, the logo and the portrait are changed in `data/site.json` and `img/`, not in the CMS.
- The temporary "Layout & color" button is `picker.css` plus the last block of `common.js`. When Samuel has chosen: delete both, then delete the two unused layouts (their CSS, JS, generator in `build.py`) and make the chosen one the root.


## Demo

To try the CMS, mock checkout, newsletter and form collection on your own computer, read DEMO-GUIDE.md and run `python3 demo_server.py`.

## Images

`build.py` makes small WebP copies (480, 960 and up to 1600 px wide) of every photo and uses them in the pages, so the site loads fast. This needs Pillow. On Cloudflare Pages set the build command to `pip install pillow && python3 build.py`. Without Pillow the originals are used and the site still works, only slower.


## Search engines (SEO)
- Every artwork has its own page (`work-<name>.html`, shown as `/work-<name>` on the live site) with a proper title, description, a share picture, and structured data for Google (artwork details, price and availability when a price is set).
- Every page has a title, description, canonical link, Open Graph and Twitter share tags, and one main heading. `sitemap.xml` and `robots.txt` are made on every build, and `404.html` is the "page not found" page.
- Before launch set `site_url` in `data/contact.json` (for example `https://artpostlesam.com`). The canonical links and the sitemap use it. The build prints a note while it is still the placeholder.
- Set the build command to `pip install pillow && CLEAN_URLS=1 python3 build.py`. `CLEAN_URLS=1` makes the links `/works` instead of `/works.html`, which is how Cloudflare Pages serves them.
- Only the Gallery layout (site root) is meant for search engines while you are choosing; the Original and Salon pages carry `noindex`. When a layout is chosen, move it to the root and delete the others.
- After launch: add the site in Google Search Console, submit `sitemap.xml`, and add an Instagram or portfolio link back to the site.
- Descriptions: each artwork's first description paragraph is used. Pages added in the CMS have an optional "Search description" box.

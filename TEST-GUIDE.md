# Test guide (staging)

Run locally: `OUT=site python3 build.py` then open site/index.html.

Test shop (shop_mode "dummy" in data/settings.json)
1. Open Shop, add a print, apply WELCOME15 or SAVE5000 (needs N30,000+), press Checkout.
2. Fill name, phone, address as a buyer. Pay with the pre-filled test card, OTP 123456.
3. Open "Test orders" (footer link) to see the order, change status (New, Paid, Packed, Shipped, Delivered), download CSV.
Orders and stock live in that browser only. Live mode (shop_mode "live") uses each product's Paystack or Flutterwave link instead.

Pop-up: add ?pop=1 to the home address to force it. Settings: data/settings.json (layout, theme, show_picker, switches).
Admin: pagescms.org, sign in with GitHub, open the repo. Every file in data/ appears as a form. Saved changes rebuild the site in 1 to 2 minutes.

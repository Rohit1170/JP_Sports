# JB Sports: launch checklist

`[x]` done · `[ ]` to do · **(you)** needs something from you · everything else Claude builds

## Done
- [x] Server and database replace browser-only storage
- [x] Admin panel behind a password, with a 12-hour session
- [x] Orders priced, stock-checked and coupon-checked on the server
- [x] Coupon codes hidden from visitors
- [x] Customer sign-in with an email code, stored in SQLite
- [x] Codes sent by email (Gmail, for testing)
- [x] UPI payments straight to the store's UPI ID: QR code + "open UPI app" button, customer enters the UTR, admin confirms against the bank, unpaid orders auto-cancel and release stock (set it up in Admin → Settings)
- [x] Fake card / net-banking form removed (needs a gateway)
- [x] Design update of 14 Dec: jersey styles, EMI removed, WhatsApp number setting, counter bill (in-store sale), quick home delivery within a radius (map at checkout), Completed tab

---

## Start now, in parallel (you)
These take days to weeks to come through, so start them while we build.
- [ ] **(you)** Razorpay (or Cashfree) account and KYC: PAN, business bank account, GSTIN or business proof
- [ ] **(you)** GSTIN, legal business name, registered address, support phone and email
- [ ] **(you)** Domain name (for example jbsports.in)
- [ ] **(you)** Shiprocket (or Delhivery) account
- [ ] **(you)** Real product list: names, prices, MRP, sizes, stock per size, HSN code, GST rate, photos

## Step 1: Data foundation
Everything later depends on this.
- [x] Stock per size (UK 7, UK 8…, S–XXL): sizes with no stock can't be picked, quantity capped per size
- [ ] A SKU per size
- [ ] Orders, order items and stock move from db.json into SQLite, with a stock history (sales, restocks, cancellations)
- [ ] Saved addresses stored on the account
- [ ] Wishlist stored on the account
- [ ] Cart kept on the account when signed in, merged with the guest cart at sign-in
- [x] Product photos saved as files (data/photos/), resized and compressed in the admin before upload
- [ ] Admin: list of registered customers, with their orders
- [ ] Admin saves single changes instead of the whole store (fixes the two-tabs-overwrite problem)
- [ ] Automatic daily database backups, keeping the last 14
- [ ] Update Node to 22.13+ LTS (removes the "experimental" SQLite flag)

## Step 2: Payments
UPI to your own UPI ID is done. These need your Razorpay keys (for automatic confirmation, cards and net banking).
- [ ] **(you)** Business UPI ID, set in Admin → Settings, then a ₹1 test payment
- [ ] Razorpay Checkout for UPI, cards, net banking and wallets, with automatic payment confirmation (no manual checking)
- [x] Order states: awaiting payment → placed → packed → shipped → delivered, plus cancelled
- [ ] Payment checked on the server (signature and webhook), so an order can't be faked as paid
- [x] Stock held while waiting for payment, then released if unpaid
- [ ] Refunds from the admin when an order is cancelled
- [ ] Cash on delivery rules: maximum order value, and which pincodes allow it

## Step 3: Order emails, invoices, shipping
- [ ] Order confirmation email to the customer, and a new-order alert to the store
- [ ] Emails when an order is shipped (with tracking link), delivered or cancelled
- [ ] Proper GST invoices: invoice number series, HSN codes, CGST/SGST or IGST by state, PDF download
- [ ] **(you)** Shipping charges and free-shipping threshold, editable in the admin (today fixed at ₹79 / ₹149 / free above ₹999)
- [ ] Shiprocket: real pincode check and delivery dates, label and AWB creation, automatic tracking updates
- [ ] Customer can cancel before shipping; return or exchange requests, handled from the admin

## Step 4: Storefront clean-up and honesty
Some of the current homepage could mislead customers. Indian consumer law and the e-commerce rules forbid fake reviews and claims.
- [ ] Remove made-up star ratings and review counts on product pages, or build real reviews (verified buyers only)
- [ ] **(you)** Replace or remove invented numbers ("10,000+ happy athletes", "4.8★", "500+ products", "25+ sports")
- [ ] **(you)** Confirm or remove claims: "No-cost EMI", "7-day returns", "usually replies in minutes", the "Hurry, only X left" wording
- [ ] Newsletter sign-up actually saves the email, with an unsubscribe link (today it only shows a message)
- [ ] Menu and footer links that go nowhere (Hockey, Tennis, Yoga, Track order, Careers, Blogs…): link or remove them
- [ ] "Notify me when back in stock" for sold-out items
- [ ] Product data import from a spreadsheet (CSV) in the admin

## Step 5: Legal pages and business details
- [ ] **(you)** Business details on the site: legal name, address, GSTIN, contact (required by the Consumer Protection (E-Commerce) Rules 2020)
- [ ] **(you)** Grievance officer name and contact (required by the same rules)
- [ ] Terms of use, Privacy policy (DPDP Act), Returns and refunds, Shipping, Contact us pages. Claude drafts, you review.
- [ ] Consent checkbox for marketing emails and WhatsApp; customers can download or delete their data

## Step 6: Search engines and speed
- [ ] Real page addresses (/product/aura-pro-studs, /sport/football) instead of #/ links, so Google can index products
- [ ] Page titles, descriptions and share previews (Open Graph), and Product data for Google rich results
- [ ] sitemap.xml and robots.txt
- [ ] Shorter first-visit intro (3–6 seconds today, which costs sales), minified JS/CSS, WebP images
- [ ] **(you)** Google Search Console and Google Merchant Center accounts

## Step 7: Admin and staff
- [ ] Staff accounts with roles (owner, staff) instead of one shared password; sign-in by email code
- [ ] Log of who changed what
- [ ] Sales and GST reports with export
- [ ] (Optional) WhatsApp Business API, so offer messages send automatically instead of one tap each

## Step 8: Go live
- [ ] **(you)** Hosting: an Indian VPS (DigitalOcean Bangalore, AWS Mumbai) or Render/Railway
- [ ] HTTPS, domain setup, server that restarts itself (pm2/systemd), production settings
- [ ] **(you)** Business email sender (Brevo or Amazon SES) on your domain, with SPF, DKIM and DMARC records
- [ ] Off-server backups, uptime alerts, error logging
- [ ] Security headers (CSP), dependency checks, a strong admin password
- [ ] Automated tests kept in the project, run before every update
- [ ] Final pass: real ₹1 payment, refund, phones and tablets, accessibility
- [ ] Analytics (with consent)

# Scan It

**Scan ചെയ്യൂ, Points നേടൂ.** QR sticker rewards for shops. A merchant puts one sticker on each product. The customer scans it with the phone camera, logs in with an OTP and gets points, then spends them at the counter with a one-time code, or asks from home for the money by UPI. A shop can pay UPI requests itself, or add money to a reward balance (after a super admin approves its KYC) and let the super admin send them from the Payouts page. With RazorpayX set up, the super admin accepts a request and the money is sent; without it, a person sends each one and marks it paid. Holding shops' money may need a licence or a licensed partner such as RazorpayX, so check before going live.

Next.js 16, React 19, Tailwind CSS 4, PostgreSQL, Prisma 7. The customer pages, landing page and counter screen are in Malayalam and English. The rest of the merchant dashboard and the admin panel are in English.

## Start free: Supabase and Vercel

You need [Node](https://nodejs.org) 20.19 or newer, and free accounts at [GitHub](https://github.com), [Supabase](https://supabase.com) and [Vercel](https://vercel.com).

> **Read this first: what is free, and what is not**
>
> - **Vercel's free Hobby plan is only for personal, non-commercial use** ([terms](https://vercel.com/legal/terms), section 4). Use it to build, test and show demos. Move to Vercel Pro, or your own server (see "Docker" below), **before you use the site commercially**, for example before you charge a merchant. Vercel can remove a site that breaks this rule, and then every printed sticker stops working.
> - **Supabase's free plan** gives a 500 MB database. By our estimate that is over 200,000 scanned stickers, enough for your first clients. It has **no automatic backups**, and pauses a project after about a week of low activity.
> - **Real customer login costs a little.** WhatsApp and SMS companies charge for OTP messages. There is no free way to do this for the public.
> - Upgrade Supabase when the database nears 500 MB, or when losing a day of data would hurt a client. Pay for it from subscription income.

### Step 1. Create the database

1. Go to [supabase.com/dashboard](https://supabase.com/dashboard) and click **New project**. Choose the **Free** plan.
2. Create a database password with **letters and digits only**. Save it now; Supabase will not show it again.
3. For the region choose **South Asia (Mumbai)**. The app is set to run in Mumbai too, so pages load fast.
4. Wait until the project is ready.

### Step 2. Copy the two database addresses

Click **Connect** at the top of the Supabase project page. (Older guides say Settings, Database.)

| In `.env` | Copy this from Supabase | Port |
| --- | --- | --- |
| `DATABASE_URL` | **Transaction pooler**, then add `?pgbouncer=true` at the end | 6543 |
| `DIRECT_URL` | **Direct connection** | 5432 |

In both, replace `[YOUR-PASSWORD]` with your password. Copy the whole address; do not guess the host name.

### Step 3. Fill in `.env`

```bash
npm install
cp .env.example .env
```

Open `.env` and set:

- `DATABASE_URL` and `DIRECT_URL` from step 2
- `QR_SIGNING_SECRET`, `NEXTAUTH_SECRET` and `CRON_SECRET`: a different value for each, from `openssl rand -hex 32`
- `ADMIN_EMAIL` and `ADMIN_PASSWORD`: your own super admin login

Never put real keys in `.env.example`, and never upload `.env`. Git already ignores it.

### Step 4. Create the tables and the demo shop

```bash
npx prisma generate
npx prisma migrate dev
npx prisma db seed
```

The seed adds the plans, your super admin, and a demo shop with 3 products, 20 QR codes and 2 customers. **It prints the demo shop's password and PIN once. Write them down.**

If you see `Can't reach database server`, your internet has no IPv6. In Supabase, click Connect, copy the **Session pooler** address (port 5432) and use it as `DIRECT_URL`.

Later, when real data is in the database, use `npx prisma migrate deploy` to update it. Do not use `migrate dev` there: it can offer to **reset the database**, which deletes everything.

### Step 5. Try it

```bash
npm run dev
```

Open http://localhost:3000. Customer login is in demo mode: the code is shown on the screen and in the terminal. For a fixed code, set `DEV_OTP_CODE="123456"`.

| Page | Address |
| --- | --- |
| Landing page | `/` |
| Customer wallet | `/wallet` |
| Merchant, staff and super admin | `/merchant/login` |

### Step 6. Put the code on GitHub

Create an empty **private** repository on GitHub, then:

```bash
git init
git add .
git status        # check that .env is NOT in the list
git commit -m "Scan It"
git branch -M main
git remote add origin https://github.com/YOUR-NAME/scankitti.git
git push -u origin main
```

### Step 7. Deploy on Vercel

1. In Vercel click **Add New, Project** and import the repository. Leave the build settings as they are.
2. Open **Environment Variables** and add these:

| Name | Value |
| --- | --- |
| `DATABASE_URL`, `DIRECT_URL` | Same as your `.env` |
| `QR_SIGNING_SECRET`, `NEXTAUTH_SECRET`, `CRON_SECRET` | Same as your `.env` |
| `OTP_PROVIDER` | `console` for now |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | `placeholder` for now |

3. Click **Deploy**.
4. Copy your live address, for example `https://scankitti.vercel.app`. Under Settings, Environment Variables, add it as `NEXT_PUBLIC_APP_URL`.
5. Under Deployments, open the menu on the latest one and click **Redeploy**. New settings only work after a redeploy.

After this, every `git push` updates the site. If the push contains a new database migration, run `npx prisma migrate deploy` first.

`vercel.json` sets two things, both allowed on the free plan: the Mumbai region, and one daily job just after midnight in India for points expiry and birthday gifts.

**To show the live site in a presentation**, set `OTP_PROVIDER` to `demo` in Vercel and redeploy. Any phone number then gets a code in a pop-up on the screen, and no message is sent. Anyone can log in as anyone while this is on, so use sample data only, and change it back before real customers use the site.

**Otherwise, on the live site customers cannot log in until you connect WhatsApp (step 8).** This is on purpose. A demo code on a public site would let anyone log in as any phone number. The landing page, merchant dashboard, QR stickers and admin panel all work without it.

### Step 8. Connect real services

| Service | What to do |
| --- | --- |
| WhatsApp Cloud API | Needed for customer login. Set `OTP_PROVIDER="whatsapp"` and the token and phone number ID. Get these templates approved: an **authentication** template with a copy-code button (`scankitti_otp`); `scankitti_points` with three values: points, shop, balance; `scankitti_birthday` with two values: shop, points. To use an SMS company instead, see the TODO in `src/lib/otp.ts`. |
| Razorpay | Set `ONLINE_PAYMENTS="on"`; until then checkout, the reward balance and KYC are hidden, and shops pay UPI requests themselves by scanning a QR. Set the key ID and secret. Add a webhook to `https://YOUR-ADDRESS/api/webhooks/razorpay` for `payment.captured`, `order.paid` and `payment.failed`, and set its secret. |
| RazorpayX (payouts) | Without it, the super admin sends each UPI payout by hand. Set `RAZORPAYX_ACCOUNT_NUMBER` to the customer identifier (RazorpayX dashboard, My Account & Settings, Banking) and the Payouts page gets an **Accept and send** button. It uses the same key ID and secret as Razorpay. In RazorpayX, add a webhook to the same address and with the same secret for `payout.processed`, `payout.updated`, `payout.failed`, `payout.reversed` and `payout.queued`. In live mode Razorpay accepts payouts only from IP addresses you have allowlisted, and Vercel's free plan has no fixed address, so you need a host or proxy that has one. |
| Resend (email) | Needed for password reset, welcome mail and receipts. |

Until a key is set, that feature is off. Skipped and failed messages are listed under Admin, Logs.

### Before you print stickers for real products

- `NEXT_PUBLIC_APP_URL` is **inside every QR code**. If you plan to buy a domain, connect it first and print after.
- If you move to your own domain later, keep the old `vercel.app` address connected to the project, so old stickers still open.
- Back up `QR_SIGNING_SECRET`. If it is lost or changed, every printed sticker stops working.

### Look after the free plan

- **Back up every week.** You need `pg_dump` at least as new as your Supabase database version: `pg_dump "YOUR-DIRECT_URL" -n public -Fc -f scankitti-backup.dump`. Keep the file private; it holds customer phone numbers.
- **Watch the size** in Supabase under Reports, Database. Sticker PDFs and Excel files are made when you click download and are never stored.
- **If Supabase pauses the project**, open its dashboard and click Restore. While it is paused, scanning does not work.

## Which table holds what

| Data | Table |
| --- | --- |
| Users and staff | `User` (role `SUPER_ADMIN`, `OWNER` or `STAFF`) |
| Merchants and their settings | `Merchant` |
| Products, points per category | `Product`, `Category` |
| QR batches and codes | `QrBatch`, `QrCode` |
| Customers and wallets | `Customer`, `Wallet` (one wallet per customer per shop) |
| Points ledger | `PointsEntry` |
| Redemptions, campaigns | `Redemption`, `Campaign` |
| Plans, subscriptions, payments | `Plan`, `Subscription`, `Payment` |
| Notifications | `NotificationLog` |

Lookups that happen on every scan are indexed: the QR token (`QrCode.nonce`), the customer's phone (`Customer.phone`), a customer's wallets (`Wallet.customerId, merchantId`) and a wallet's ledger (`PointsEntry.walletId, createdAt`).

Supabase can publish tables through its own web API. A migration turns on row level security for every table, so that door is closed. If you add a table, enable it there too; a test checks this.

## Other ways to run it

**Your own PostgreSQL.** Put its address in both `DATABASE_URL` and `DIRECT_URL`, then follow steps 4 and 5. `npm run db:demo` adds a bigger sample shop with 60 days of activity (`owner@demo.test`, password `demo1234`, PIN `1234`). Use it only on your own computer.

**Docker, on your own server.** Fill in `.env` and `POSTGRES_PASSWORD`, then run `docker compose up -d --build`. This starts the database, runs migrations, creates the super admin, and starts the app and the hourly job. Put nginx or Caddy with HTTPS in front of port 3000. It must pass on `Host` and add the visitor's address to `X-Forwarded-For`; set `TRUSTED_PROXY_HOPS` to the number of proxies. Back up the `db` volume every day.

## How the important parts work

- **QR codes** hold a random 96-bit value and a 96-bit HMAC signature. The database stores only the random value, so a leaked database cannot be used to print stickers.
- **Single use** is one conditional database update (`UNUSED` to `USED`). However many people scan at once, one gets the points.
- **Wallets are separate for each shop.** Every change is a ledger entry; the balance always equals the sum. Points closest to expiry are spent first.
- **Points leave the wallet only when staff confirm** with their PIN. Codes last 15 minutes. A wallet has one live code at a time.
- **Plan limits** stop new products and QR codes. They never stop a customer from getting points for a sticker already printed.
- **Rate limits** live in PostgreSQL, so they hold with several app servers.
- **Months, days and birthdays** follow Indian time.

## Tests

Tests use a real PostgreSQL database with `test` in its name.

```bash
createdb scankitti_test
# Tests never use DATABASE_URL or DIRECT_URL from .env.
TEST_DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/scankitti_test" npm test
```

## Folders

```
prisma/          schema, migrations, seed and sample data
src/lib/         business rules (points.ts, plans.ts, fraud.ts, otp.ts, stickers.ts)
src/app/api/     API routes
src/app/s/       the page a sticker opens
src/app/wallet/  customer portal
src/app/dashboard/  merchant and staff
src/app/admin/   super admin
```

## Scan locations

After a customer collects points, the page asks the phone for its location. If they allow it, the server finds the nearest town in `src/data/india-towns.json` and stores only that name (`PointsEntry.place`). The exact position is not stored or sent to anyone else. The town list comes from [GeoNames](https://www.geonames.org) (`cities500`), licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

# Deploy to Hostinger (Business Web Hosting)

Business Web Hosting supports Node.js apps via hPanel's Node.js selector (Phusion Passenger). This app is built with `output: "standalone"` so it runs as a small self-contained Node server.

## 1. Enable SSH access

hPanel → **Advanced → SSH Access** → toggle on. Note the host, port, and username shown. Set a password or upload an SSH public key.

Connect from your machine:

```bash
ssh -p <port> <username>@<host>
```

## 2. Create the MySQL database

hPanel → **Databases → MySQL Databases**:
- Create a database (e.g. `u123_soji`)
- Create a database user with a strong password
- Attach the user to the database with all privileges
- Note the host (usually `localhost`), database name, username, password

Your `DATABASE_URL` will look like:

```
mysql://u123_dbuser:PASSWORD@localhost:3306/u123_soji
```

## 3. Create the Node.js application

hPanel → **Advanced → Node.js** → Create application:
- **Node version**: 20 or later
- **Application root**: e.g. `domains/sojistudio.com/soji-app` (a folder outside `public_html`)
- **Application URL**: `sojistudio.com` (and/or `www.sojistudio.com`)
- **Application startup file**: `server.js` (created by the build, step 5)

Save — hPanel creates the folder and shows an "Enter to virtual environment" command; use that or plain SSH for the steps below.

## 4. Get the code onto the server

Simplest: push this project to a private GitHub repo, then on the server:

```bash
cd domains/sojistudio.com/soji-app
git clone <your-repo-url> .
```

(Alternative: `scp -r` the project folder, or upload a zip via File Manager and extract.)

## 5. Install, build, and assemble the standalone server

```bash
npm install
npx prisma generate
npm run build
```

Next's standalone build puts a runnable server at `.next/standalone/server.js`, but it doesn't include static assets by default. Copy them in:

```bash
cp -r public .next/standalone/public
cp -r .next/static .next/standalone/.next/static
```

Point the Node.js app's **startup file** (hPanel, step 3) at:

```
.next/standalone/server.js
```

## 6. Set environment variables

hPanel → your Node.js app → **Environment variables**:

```
DATABASE_URL=mysql://u123_dbuser:PASSWORD@localhost:3306/u123_soji
AUTH_SECRET=<generate with: openssl rand -base64 32>
NEXTAUTH_URL=https://www.sojistudio.com
ADMIN_EMAIL=you@sojistudio.com
ADMIN_PASSWORD=<choose a strong password>
NODE_ENV=production
```

## 7. Run migrations and seed the admin user

Back in SSH, from the project root (not `.next/standalone`):

```bash
npx prisma migrate deploy
npm run db:seed
```

`db:seed` creates the admin login (from `ADMIN_EMAIL`/`ADMIN_PASSWORD`) and, the first time, the placeholder jobs/articles. Re-running it is safe — it only updates the admin password and skips jobs/articles that already exist (matched by slug).

## 8. Start / restart the app

hPanel → **Node.js** → your app → **Restart**. Hostinger's free SSL (Let's Encrypt) should already be active for the domain; if not, enable it under **Security → SSL**.

Visit `https://www.sojistudio.com` and `https://www.sojistudio.com/admin`.

## Redeploying after changes

```bash
cd domains/sojistudio.com/soji-app
git pull
npm install
npx prisma migrate deploy
npm run build
cp -r public .next/standalone/public
cp -r .next/static .next/standalone/.next/static
```

Then restart the app from hPanel.

## Notes

- Shared hosting Node.js apps can idle-restart between requests on low traffic — a cold request may take a second longer. This is a Hostinger platform limit, not something the app controls.
- If you outgrow shared hosting (traffic, build times, need for preview deployments), the same codebase deploys to Vercel with no code changes — only `DATABASE_URL`/`AUTH_SECRET` need to move with it.

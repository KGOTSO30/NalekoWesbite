# Naleko Digital Solutions — Website & Talent Community API

Corporate website for **Naleko Digital Solutions** (`https://naleko.com`) paired with a Node.js/Express REST API that submits Talent Community applications and CV attachments directly to Salesforce CRM.

---

## 1. System Architecture

```text
Browser ([https://naleko.com/Community/](https://naleko.com/Community/))
   │  1. Silent GET /health wake-up ping on page load
   │  2. POST /talent-community (multipart/form-data: fields + PDF/DOCX CV)
   ▼
Express API on Render ([https://nalekowesbite-v2.onrender.com](https://nalekowesbite-v2.onrender.com))
   │  3. Stateless OAuth 2.0 Client Credentials Flow (POST /services/oauth2/token)
   ▼
Salesforce CRM ([https://naleko.my.salesforce.com](https://naleko.my.salesforce.com) — REST API v67.0)
   ├── Creates Talent_Community_Application__c record
   └── Uploads & links CV / supporting files via ContentVersion
```

* **Frontend:** Static HTML5, Tailwind CSS v4, Alpine.js, and Vanilla JavaScript hosted on GoDaddy cPanel (`https://naleko.com`).
* **Backend API:** Node.js + Express (`Backend/server.js`) hosted on Render (`https://nalekowesbite-v2.onrender.com`). Because GoDaddy shared cPanel does not provide a Node.js runtime or DNS subdomain access, the API runs on Render's free tier and communicates with `naleko.com` via CORS.
* **Authentication:** Stateless server-to-server **OAuth 2.0 Client Credentials Flow** (`grant_type=client_credentials`). Render's free tier uses an ephemeral filesystem that resets whenever the container spins down after 15 minutes of inactivity; Client Credentials authentication avoids storing or rotating refresh tokens on disk.

---

## 2. Repository Structure

```text
NalekoWesbite/
├── Backend/
│   ├── server.js              # Express routes (/health, /talent-community), CORS & Salesforce payload mapping
│   ├── salesforceClient.js    # Stateless OAuth Client Credentials auth & Salesforce REST API helpers
│   ├── uploadMiddleware.js    # Multer memory-storage validation (PDF/DOCX only, 5 MB max per file)
│   └── .env.example           # Template for required backend environment variables
├── src/
│   ├── StylesFinal.css        # Tailwind CSS v4 source stylesheet
│   ├── output.css             # Compiled and minified stylesheet loaded by production HTML pages
│   └── talent-community.js    # Frontend validation, Render wake-up ping, submission & redirect logic
├── Web-Pages/                 # Inner HTML pages (Community, Training, Events, Thank You, etc.)
├── index.html                 # Main landing page
├── .htaccess                  # Clean URL routing and HTTPS redirects for Apache/cPanel
├── package.json               # Unified dependencies and build/start scripts for frontend & backend
└── .gitignore                 # Excludes node_modules, .env, .history, .sf, and .sfdx
```

---

## 3. Prerequisites & Local Development Setup

### Prerequisites
* **Node.js** v20+ (`node -v`)
* **VS Code** with the **Live Server** extension (for previewing static HTML pages locally)

### Step 1: Install Unified Dependencies
Run from the repository root (`NalekoWesbite/`):
```bash
npm install
```

### Step 2: Configure Local Environment Variables
Copy `Backend/.env.example` to `Backend/.env` and populate your Salesforce External Client App credentials:
```bash
cp Backend/.env.example Backend/.env
```

```env
PORT=3001
ALLOWED_ORIGINS=[https://naleko.com](https://naleko.com),[https://www.naleko.com](https://www.naleko.com),[http://127.0.0.1:5500](http://127.0.0.1:5500),http://localhost:5500,[http://127.0.0.1:5501](http://127.0.0.1:5501),http://localhost:5501,[http://127.0.0.1:5503](http://127.0.0.1:5503),http://localhost:5503
SALESFORCE_CLIENT_ID=your_consumer_key_here
SALESFORCE_CLIENT_SECRET=your_consumer_secret_here
SALESFORCE_LOGIN_URL=[https://naleko.my.salesforce.com](https://naleko.my.salesforce.com)
```

### Step 3: Run Locally
* **Start the Backend API:**
  ```bash
  npm start
  ```
  Verify the server is running at `http://localhost:3001/health` (`{"status":"ok","salesforceConfigured":true}`).
* **Watch & Compile Tailwind CSS (when editing styles):**
  ```bash
  npm run watch:css
  ```
  Before committing CSS changes, build the minified production stylesheet:
  ```bash
  npm run build:css
  ```
* **Preview Frontend Pages:** Open any `.html` file with VS Code **Live Server**. `src/talent-community.js` automatically detects `localhost` / `127.0.0.1` and routes form submissions to `http://localhost:3001` and redirects to `/Web-Pages/TalentThankYouPage-Test.html`.

---

## 4. Environment Variables Reference

| Variable | Required | Description |
| :--- | :--- | :--- |
| `PORT` | No | Local API port (defaults to `3001`; Render injects its own `PORT` automatically). |
| `ALLOWED_ORIGINS` | Yes | Comma-separated CORS origins. Include your local Live Server port (e.g., `http://127.0.0.1:5501`) locally; restrict to `https://naleko.com,https://www.naleko.com` in production. |
| `SALESFORCE_CLIENT_ID` | Yes | Consumer Key from the Salesforce External Client App. |
| `SALESFORCE_CLIENT_SECRET` | Yes | Consumer Secret from the Salesforce External Client App. |
| `SALESFORCE_LOGIN_URL` | Yes | Org My Domain URL (`https://naleko.my.salesforce.com` — do not include a trailing slash). |

---

## 5. Salesforce Configuration & Field Mapping

### External Client App Settings (`naleko.my.salesforce-setup.com`)
In **Setup → External Client App Manager**, the integration app requires:
* **OAuth Scopes:** `Manage user data via APIs (api)`
* **Flow Enablement:** **Enable Client Credentials Flow** checked under both **Settings** and **Policies**
* **Permitted Users:** `Admin approved users are pre-authorized` (with the integration user's Profile/Permission Set assigned and configured under **Run As (Username)**)
* **IP Relaxation:** `Relax IP restrictions` (required for dynamic Render cloud IP addresses)

### Object & Field Mapping (`Talent_Community_Application__c`)

| Form Input (`req.body`) | Salesforce Field API Name | Salesforce Data Type | Notes |
| :--- | :--- | :--- | :--- |
| `firstName` | `First_Name__c` | Text(80) | Required |
| `lastName` | `Last_Name__c` | Text(80) | Required |
| `email` | `Email_Address__c` | Email | Required |
| `phone` | `Contact_Number__c` | Phone | Required |
| `location` | `Current_Location_Text__c` | Text(255) | Required (`Current_Location__c` is a Geolocation compound field and must not receive strings) |
| `interest` | `Area_of_Interest__c` | Picklist | Required (HTML `<option>` values must match active Salesforce picklist values) |
| `opportunity` | `Opportunity_Type__c` | Picklist | Required (HTML `<option>` values must match active Salesforce picklist values) |
| `linkedin` | `Profile_Link__c` | URL | Optional |
| `portfolio` | `Portfolio_or_Website__c` | URL | Optional |
| `summary` | `Career_Summary__c` | Long Text Area(32768) | Optional |
| `consent` | `Processing_Consent__c` | Checkbox | Boolean `true` |
| `cv` / `supporting` | `ContentVersion` | File | Linked via `FirstPublishLocationId` to the created `Talent_Community_Application__c` ID |

---

## 6. Production Deployment

### Backend (Render — `naleko-talent-api`)
* **Service URL:** `https://nalekowesbite-v2.onrender.com`
* **Branch:** `main` (Auto-Deploy enabled on commit)
* **Root Directory:** *(blank — uses root `package.json`)*
* **Build Command:** `npm install`
* **Start Command:** `npm start`
* **Environment Variables:** Configure `ALLOWED_ORIGINS`, `SALESFORCE_CLIENT_ID`, `SALESFORCE_CLIENT_SECRET`, and `SALESFORCE_LOGIN_URL` directly in the Render **Environment** dashboard (never upload a `.env` file).

### Frontend (GoDaddy cPanel — `naleko.com`)
1. Ensure `src/talent-community.js` points production traffic to `https://nalekowesbite-v2.onrender.com` and redirects successful submissions to `/Thank-You/`.
2. Upload or sync updated static files (`index.html`, `Web-Pages/`, `src/`, `.htaccess`) from `main` into `public_html` via cPanel **File Manager** or **Git™ Version Control**.

---

## 7. Git & Branch Management Workflow

### Ground Rules
* **Never commit secrets or local caches:** `.env`, `Backend/.env`, `node_modules/`, `.history/`, `.sf/`, and `.sfdx/` are excluded by `.gitignore`. Never force-add them.
* **Always branch from `main`:**
  ```bash
  git checkout main
  git pull origin main
  git checkout -b feature/your-feature-name
  ```

### Syncing Feature Branches With `main`
If a feature branch falls behind `main` or contains legacy tracked cache folders (`node_modules/`, `.history/`, `.sfdx/`), back up any unmerged local files and reset the branch cleanly to `main` rather than force-merging:
```bash
git fetch origin
git reset --hard origin/main
```

---

## 8. Troubleshooting Quick Reference

* **CORS Error on Localhost (`No 'Access-Control-Allow-Origin' header`):** Add your active VS Code Live Server origin (such as `http://127.0.0.1:5501` and `http://localhost:5501`) to `ALLOWED_ORIGINS` in `Backend/.env` and restart `npm start`.
* **Render Cold-Start Delay (30–50 seconds):** Free Render instances sleep after 15 minutes of inactivity. `src/talent-community.js` sends a non-blocking `GET /health` request as soon as `/Community/` loads so the container wakes up while the applicant fills out the form.
* **Salesforce `JSON_PARSER_ERROR`:** Indicates a field data-type mismatch on `Talent_Community_Application__c` (for example, sending text to `Current_Location__c` instead of `Current_Location_Text__c`). Check Render **Logs** for the exact field ID and message.
* **Salesforce `unknown_error` / `invalid_client` on Token Request:** Verify in Render **Environment** that `SALESFORCE_LOGIN_URL` is `https://naleko.my.salesforce.com` with no trailing slash and that none of the variables contain leading/trailing spaces or quotes.

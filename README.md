<div align="center">

# 💠 Loyalty360 — Next-Gen Multi-Tenant Retail Loyalty SaaS

**Turn every checkout into a lifelong VIP member.**  
*Unified multi-tenant loyalty engine with instant QR digital wallets, real-time POS terminals, automated HTML e-receipts, and Polar SaaS subscription billing.*

[![Live App](https://img.shields.io/badge/Live_Demo-Vercel-00C896?style=for-the-badge&logo=vercel&logoColor=white)](https://loyalty360-saas.vercel.app)
[![API Health](https://img.shields.io/badge/API_Status-Healthy-0EA5E9?style=for-the-badge&logo=node.js&logoColor=white)](https://loyalty360-saas-server.vercel.app/api/health)
[![Stack](https://img.shields.io/badge/MERN-React_18_%7C_Express_5_%7C_MongoDB-6366F1?style=for-the-badge)](#tech-stack)

</div>

---

## 🚀 Live Production Links

- **Frontend Web App (Aurora Glass UI):** [https://loyalty360-saas.vercel.app](https://loyalty360-saas.vercel.app)
- **Backend REST API (Serverless):** [https://loyalty360-saas-server.vercel.app](https://loyalty360-saas-server.vercel.app)
- **Health Check Endpoint:** [https://loyalty360-saas-server.vercel.app/api/health](https://loyalty360-saas-server.vercel.app/api/health)

---

## ✨ Key Highlights & Features

### 1. Strict Multi-Tenant Role Architecture (4 Isolated Portals)
- **🛡️ Super Admin (`Global Control Hub`):** Platform-wide tenant governance, live MRR & active merchant metrics, fraud/audit anomaly feeds, and cascade tenant deletion.
- **🏢 Business Owner (`Merchant Studio`):** Custom reward catalog builder, cashier staff provisioning, customer retention analytics, and Polar SaaS plan upgrades.
- **⚡ Cashier (`Zero-Latency POS Terminal`):** Instant QR/Customer ID lookup, real-time point accrual based on purchase amount, one-click reward redemption, and live thermal receipt previews.
- **💳 Customer (`3D Holographic VIP Wallet`):** Interactive 3D metallic/holographic membership card, instant QR pass for in-store scanning, tier progress tracking, and reward redemption history.

### 2. Automated Omnichannel & SaaS Integrations
- **📧 Branded HTML E-Receipts:** Automated transactional email invoices sent via Nodemailer upon every point accrual or reward redemption.
- **💎 Polar.sh SaaS Billing:** Integrated merchant subscription checkout and tier management.
- **🎨 Aurora Glass FinTech Design System:** Modern glassmorphic UI with responsive bento grids, dynamic role-based navigation rails, and micro-interactions.

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite, Tailwind CSS, Lucide Icons, QRCode.react |
| **Backend** | Node.js, Express 5, JWT Authentication, BcryptJS |
| **Database** | MongoDB Atlas, Mongoose ODM (Tenant-Scoped Schemas) |
| **Integrations** | Polar.sh API (SaaS Billing), Nodemailer (HTML E-Receipts) |
| **Deployment** | Vercel (Serverless Express API + Static Edge Frontend) |

---

## 📂 Project Structure

```text
loyalty360-saas/
├── client/                     # React + Vite Frontend (Aurora Glass UI)
│   ├── src/
│   │   ├── components/         # Portals, 3D VIP Card, POS Terminal, Modals
│   │   ├── services/           # Centralized API client (api.js)
│   │   └── App.jsx             # Role router & workspace shell
│   └── package.json
├── server/                     # Node.js + Express 5 Backend
│   ├── api/
│   │   └── index.js            # Vercel serverless entry handler
│   ├── config/                 # MongoDB connection manager
│   ├── controllers/            # Auth, Loyalty, Analytics, SaaS logic
│   ├── models/                 # User, Business, LoyaltyAccount, Reward, Transaction
│   ├── routes/                 # Modular REST API endpoints
│   ├── server.js               # Express application & middleware
│   └── vercel.json             # Serverless routing configuration
└── README.md
```

---

## ⚙️ Local Development Setup

### 1. Clone the Repository
```bash
git clone [https://github.com/JeenanthR/loyalty360-saas.git](https://github.com/JeenanthR/loyalty360-saas.git)
cd loyalty360-saas
```

### 2. Configure Backend (`server/.env`)
Create a `.env` file inside the `server/` directory with the following variables:
```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret_key
POLAR_ACCESS_TOKEN=your_polar_access_token
POLAR_PRODUCT_ID=your_polar_product_id
EMAIL_USER=your_gmail_address
EMAIL_PASS=your_gmail_app_password
ADMIN_EMAIL=admin360@gmail.com
ADMIN_PASSWORD=your_admin_password
```

### 3. Run Backend Server
```bash
cd server
npm install
npm start
```

### 4. Run Frontend Client
```bash
cd client
npm install
npm run dev
```

---

## 🔐 Demo & Testing Flow

1. **Super Admin:** Sign in with the platform admin credentials to monitor global businesses, revenue metrics, and fraud/audit logs.
2. **Business Owner:** Register a new business account, create custom loyalty rewards, and add cashier accounts.
3. **Customer:** Register as a customer to generate a 3D VIP membership card and scannable QR pass.
4. **Cashier POS:** Log in as a cashier, enter/scan the customer's QR code, award points on purchases, redeem rewards, and trigger automated HTML e-receipts.

---

<div align="center">
Built with ❤️ for modern retail retention • <strong>Loyalty360 SaaS</strong>
</div>

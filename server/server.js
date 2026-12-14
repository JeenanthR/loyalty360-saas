import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import connectDB from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import loyaltyRoutes from "./routes/loyaltyRoutes.js";
import adminAndAnalyticsRoutes from "./routes/adminAndAnalyticsRoutes.js";
import integrationRoutes from "./routes/integrationRoutes.js";

dotenv.config();

const app = express();
app.use(cors({ origin: "*", methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"], allowedHeaders: ["Content-Type", "Authorization"] }));
app.options("*", cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    res.status(500).json({ message: "Database connection failed", error: err.message });
  }
});

app.get("/", (req, res) => {
  res.json({ success: true, message: "Welcome to Loyalty360 API" });
});

app.get("/api/health", (req, res) => {
  res.status(200).json({ success: true, message: "Loyalty360 backend is running!", status: "Healthy" });
});


// Direct Super Admin Cascade Delete Company Route
app.delete("/api/admin/businesses/:id", async (req, res) => {
  try {
    const bId = req.params.id;
    const { default: Business } = await import("./models/Business.js");
    const { default: User } = await import("./models/User.js");
    await Business.findByIdAndDelete(bId);
    await User.deleteMany({ businessId: bId });
    try { const { default: Reward } = await import("./models/Reward.js"); await Reward.deleteMany({ businessId: bId }); } catch {}
    try { const { default: LoyaltyAccount } = await import("./models/LoyaltyAccount.js"); await LoyaltyAccount.deleteMany({ businessId: bId }); } catch {}
    try { const { default: Transaction } = await import("./models/Transaction.js"); await Transaction.deleteMany({ businessId: bId }); } catch {}
    res.json({ message: "Company, owner, cashiers, and all tenant data permanently deleted." });
  } catch (err) {
    console.error("Delete company error:", err);
    res.status(500).json({ message: err.message });
  }
});

app.use("/api/analytics", adminAndAnalyticsRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/loyalty", loyaltyRoutes);
app.use("/api/saas", adminAndAnalyticsRoutes);
app.use("/api/integrations", integrationRoutes);

const PORT = process.env.PORT || 5000;

if (!process.env.VERCEL) {
  connectDB().then(() => {
    app.listen(PORT, () => {
      console.log(`Loyalty360 server running on port ${PORT}`);
    });
  });
}

export default app;

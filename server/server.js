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
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/", (req, res) => {
  res.json({ success: true, message: "Welcome to Loyalty360 API" });
});

app.get("/api/health", (req, res) => {
  res.status(200).json({ success: true, message: "Loyalty360 backend is running!", status: "Healthy" });
});

app.use("/api/analytics", adminAndAnalyticsRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/loyalty", loyaltyRoutes);
app.use("/api/saas", adminAndAnalyticsRoutes);
app.use("/api/integrations", integrationRoutes);

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`Loyalty360 server running on port ${PORT}`);
  });
};

startServer();

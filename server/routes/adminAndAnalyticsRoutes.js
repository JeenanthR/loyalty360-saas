import express from "express";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/User.js";
import Business from "../models/Business.js";
import CustomerAccount from "../models/CustomerAccount.js";
import Transaction from "../models/Transaction.js";

const router = express.Router();

// In-memory global platform announcement banner
let platformBroadcast = {
  active: false,
  message: "",
  type: "info",
  updatedAt: null
};

const verifyAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "No token provided." });
    }
    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select("-password");
    if (!user) return res.status(401).json({ message: "User not found." });
    req.user = user;
    next();
  } catch (err) {
    res.status(401).json({ message: "Invalid or expired token." });
  }
};

const requireAdmin = (req, res, next) => {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ message: "Super Admin access required." });
  }
  next();
};

// GET /api/analytics/broadcast (Public/Authenticated banner check)
router.get("/broadcast", (req, res) => {
  res.json(platformBroadcast);
});

// POST /api/analytics/admin/broadcast (Super Admin publish/clear banner)
router.post("/admin/broadcast", verifyAuth, requireAdmin, (req, res) => {
  const { active, message, type } = req.body;
  platformBroadcast = {
    active: Boolean(active && message?.trim()),
    message: message?.trim() || "",
    type: type || "info",
    updatedAt: new Date()
  };
  res.json({
    message: platformBroadcast.active ? "Global broadcast published to all portals!" : "Broadcast cleared.",
    broadcast: platformBroadcast
  });
});

// GET /api/analytics/business
router.get("/business", verifyAuth, async (req, res) => {
  try {
    const businessId = req.user.businessId;
    const totalCustomers = await CustomerAccount.countDocuments({ business: businessId });
    const txs = await Transaction.find({ business: businessId });

    const totalPointsIssued = txs.filter(t => t.type === "earn").reduce((sum, t) => sum + (t.points || 0), 0);
    const totalPointsRedeemed = txs.filter(t => t.type === "redeem").reduce((sum, t) => sum + (t.points || 0), 0);

    res.json({ totalCustomers, totalPointsIssued, totalPointsRedeemed });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/analytics/admin (Overview + System Health + Audit Feed)
router.get("/admin", verifyAuth, requireAdmin, async (req, res) => {
  try {
    const [totalBusinesses, totalUsers, proBusinesses, businesses, recentTransactions] = await Promise.all([
      Business.countDocuments(),
      User.countDocuments(),
      Business.countDocuments({ plan: "pro" }),
      Business.find().sort({ createdAt: -1 }),
      Transaction.find()
        .populate("customer", "name email")
        .populate("business", "businessName")
        .sort({ createdAt: -1 })
        .limit(20)
    ]);

    const systemHealth = {
      mongodb: mongoose.connection.readyState === 1 ? "Connected" : "Disconnected",
      gmailOtp: process.env.EMAIL_USER ? "Configured" : "Missing",
      polarBilling: process.env.POLAR_ACCESS_TOKEN ? "Sandbox Active" : "Simulated",
      whatsappBot: process.env.WHATSAPP_TOKEN ? "Live" : "Sandbox Ready"
    };

    res.json({
      totalBusinesses,
      totalUsers,
      proBusinesses,
      businesses,
      recentTransactions,
      systemHealth,
      broadcast: platformBroadcast
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/analytics/admin/users
router.get("/admin/users", verifyAuth, requireAdmin, async (req, res) => {
  try {
    const users = await User.find().select("-password -otpCode").sort({ createdAt: -1 });
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PATCH /api/analytics/admin/promote
router.patch("/admin/promote", verifyAuth, requireAdmin, async (req, res) => {
  try {
    const { email, makeAdmin } = req.body;
    const cleanEmail = email?.trim().toLowerCase();
    const rootAdmin = (process.env.ADMIN_EMAIL || "admin360@gmail.com").trim().toLowerCase();

    if (!cleanEmail) return res.status(400).json({ message: "User email is required." });
    if (cleanEmail === rootAdmin && makeAdmin === false) {
      return res.status(403).json({ message: "Root Super Admin cannot be demoted." });
    }

    const targetUser = await User.findOne({ email: cleanEmail });
    if (!targetUser) return res.status(404).json({ message: "No registered account found with this Gmail." });

    targetUser.role = makeAdmin ? "admin" : "customer";
    targetUser.isVerified = true;
    await targetUser.save();

    res.json({
      message: makeAdmin
        ? `${targetUser.email} promoted to Platform Super Admin!`
        : `${targetUser.email} changed back to standard user.`,
      user: targetUser
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// DELETE /api/analytics/admin/users/:id
router.delete("/admin/users/:id", verifyAuth, requireAdmin, async (req, res) => {
  try {
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ message: "User not found." });
    const rootAdmin = (process.env.ADMIN_EMAIL || "admin360@gmail.com").trim().toLowerCase();
    if (target.email === rootAdmin) {
      return res.status(403).json({ message: "Root Super Admin account cannot be deleted." });
    }
    await User.findByIdAndDelete(req.params.id);
    res.json({ message: `Deleted account: ${target.email}` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PATCH /api/analytics/admin/business/:id/toggle
router.patch("/admin/business/:id/toggle", verifyAuth, requireAdmin, async (req, res) => {
  try {
    const biz = await Business.findById(req.params.id);
    if (!biz) return res.status(404).json({ message: "Business not found." });
    biz.isActive = !biz.isActive;
    await biz.save();
    res.json({ message: `Business ${biz.isActive ? "activated" : "suspended"}`, business: biz });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PATCH /api/analytics/admin/business/:id/plan (Free <-> Pro manual override)
router.patch("/admin/business/:id/plan", verifyAuth, requireAdmin, async (req, res) => {
  try {
    const biz = await Business.findById(req.params.id);
    if (!biz) return res.status(404).json({ message: "Business not found." });
    biz.plan = biz.plan === "pro" ? "free" : "pro";
    await biz.save();
    res.json({ message: `${biz.businessName} switched to ${biz.plan.toUpperCase()} plan.`, business: biz });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

export default router;

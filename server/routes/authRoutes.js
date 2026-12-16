import mongoose from "mongoose";
import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import nodemailer from "nodemailer";
import User from "../models/User.js";
import Business from "../models/Business.js";

const router = express.Router();

const DISPOSABLE = ["tempmail.com", "throwawaymail.com", "mailinator.com", "guerrillamail.com", "10minutemail.com", "yopmail.com", "trashmail.com", "fakeinbox.com"];
const isValidEmail = (e) => /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(e) && !DISPOSABLE.includes(e.split("@")[1]?.toLowerCase());
const isStrongPw = (p) => /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^()_\-+=]).{8,}$/.test(p);

const sendOtp = async (to, name, otp) => {
  const t = nodemailer.createTransport({
    service: "gmail",
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS?.replace(/\s+/g, "") }
  });
  await t.sendMail({
    from: `"Loyalty360 Cloud" <${process.env.EMAIL_USER}>`,
    to,
    subject: `${otp} is your Loyalty360 verification code`,
    html: `<div style="font-family:Arial;padding:20px;border:1px solid #ddd;border-radius:10px;"><h2>Verify Account</h2><p>Hi <b>${name}</b>, your OTP is:</p><h1 style="letter-spacing:6px;color:#059669;">${otp}</h1><p>Valid for 10 mins.</p></div>`
  });
};

// POST /api/auth/register
router.post("/register", async (req, res) => {
  try {
    const { name, email, password, role, businessName, businessId, phone, whatsappOptIn } = req.body;
    const cleanEmail = email?.trim().toLowerCase();

    if (req.body.portalMode === "customer" && role && role !== "customer") {
      return res.status(403).json({ message: "Customer Portal only allows VIP Customer registration." });
    }
    if (role === "admin") {
      return res.status(403).json({ message: "Platform Admin registration is restricted." });
    }
    if (!name || !cleanEmail || !password) return res.status(400).json({ message: "All fields required." });
    if (!isValidEmail(cleanEmail)) return res.status(400).json({ message: "Use a valid real email address." });
    if (!isStrongPw(password)) return res.status(400).json({ message: "Password needs 8+ chars, Uppercase, Lowercase, Number & Symbol." });

    const existing = await User.findOne({ email: cleanEmail });
    if (existing && existing.isVerified) return res.status(400).json({ message: "Email already activated. Please sign in directly." });

    if ((role || "customer") === "customer") {
      if (!existing || existing.role !== "customer") {
        return res.status(403).json({
          message: "Email not pre-registered by a Business Owner. Ask your store owner to register your email first, then activate here."
        });
      }
    }
    const cleanBizId = String(businessId || "").trim();
    if (role === "cashier") {
      if (!cleanBizId || !mongoose.Types.ObjectId.isValid(cleanBizId)) {
        return res.status(400).json({ message: "Invalid Tenant ID format. Please select a store from dropdown." });
      }
      const foundBiz = await Business.findById(cleanBizId);
      if (!foundBiz) {
        return res.status(400).json({ message: "Store no longer exists. Refresh page and select an active store." });
      }
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpires = new Date(Date.now() + 10 * 60 * 1000);

    let user = existing || new User({ email: cleanEmail, role: role || "customer", businessId: role === "cashier" ? cleanBizId : null });
    Object.assign(user, { name, password: hashedPassword, phone: phone || "", whatsappOptIn: whatsappOptIn ?? true, isVerified: false, otpCode: otp, otpExpires });
    await user.save();

    if (role === "business" && !user.businessId) {
      const biz = await Business.create({ owner: user._id, businessName: businessName || name + " Store", plan: "free" });
      user.businessId = biz._id;
      await user.save();
    }

    await sendOtp(cleanEmail, name, otp);
    res.status(201).json({ requiresVerification: true, email: cleanEmail, message: "OTP sent to " + cleanEmail });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/auth/verify-otp
router.post("/verify-otp", async (req, res) => {
  try {
    const { email, otp } = req.body;
    const user = await User.findOne({ email: email?.trim().toLowerCase() });
    if (!user || user.otpCode !== otp?.trim() || user.otpExpires < new Date()) {
      return res.status(400).json({ message: "Invalid or expired OTP." });
    }

    Object.assign(user, { isVerified: true, otpCode: null, otpExpires: null });
    await user.save();
    const business = user.businessId ? await Business.findById(user.businessId) : null;
    const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: "7d" });
    res.json({ message: "Email verified!", token, user: { id: user._id, name: user.name, email: user.email, role: user.role, businessId: user.businessId }, business });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/auth/resend-otp
router.post("/resend-otp", async (req, res) => {
  try {
    const user = await User.findOne({ email: req.body.email?.trim().toLowerCase() });
    if (!user) return res.status(404).json({ message: "User not found." });
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    Object.assign(user, { otpCode: otp, otpExpires: new Date(Date.now() + 10 * 60 * 1000) });
    await user.save();
    await sendOtp(user.email, user.name, otp);
    res.json({ message: "New OTP sent!" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const cleanEmail = email?.trim().toLowerCase();
    const adminEmail = (process.env.ADMIN_EMAIL || "admin360@gmail.com").trim().toLowerCase();
    const adminPass = (process.env.ADMIN_PASSWORD || "Admin@360!").trim();

    // Direct Root Super Admin check
    if (cleanEmail === adminEmail && password === adminPass) {
      if (req.body.portalMode === "customer") {
        return res.status(403).json({ message: "Access Denied: Admin accounts cannot sign in to the Customer Portal." });
      }
      let adminUser = await User.findOne({ email: adminEmail });
      if (!adminUser) {
        const hashed = await bcrypt.hash(adminPass, 10);
        adminUser = await User.create({
          name: "Platform Super Admin",
          email: adminEmail,
          password: hashed,
          role: "admin",
          isVerified: true
        });
      } else if (adminUser.role !== "admin") {
        adminUser.role = "admin";
        adminUser.isVerified = true;
        await adminUser.save();
      }

      const token = jwt.sign({ id: adminUser._id, role: "admin" }, process.env.JWT_SECRET, { expiresIn: "7d" });
      return res.json({
        message: "Super Admin authenticated!",
        token,
        user: { id: adminUser._id, name: adminUser.name, email: adminUser.email, role: "admin", businessId: null },
        business: null
      });
    }

    const user = await User.findOne({ email: cleanEmail });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(400).json({ message: "Invalid email or password." });
    }
    if (req.body.portalMode === "customer" && user.role !== "customer") {
      return res.status(403).json({ message: `Access Denied: ${user.role.toUpperCase()} accounts cannot sign in here. Please use Business / Staff Sign In.` });
    }
    if (user.isVerified === false) {
      if (user.role === "customer" && !user.otpCode) {
        return res.status(403).json({ message: "Account registered by store, but not activated yet. Click 'Activate Account' to set your password and verify via Gmail OTP." });
      }
      return res.status(403).json({ requiresVerification: true, email: user.email, message: "Verify your OTP first." });
    }

    const business = user.businessId ? await Business.findById(user.businessId) : null;
    if (business && !business.isActive && user.role !== "admin") {
      return res.status(403).json({ message: "Business suspended." });
    }

    const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: "7d" });
    res.json({ message: "Login successful!", token, user: { id: user._id, name: user.name, email: user.email, role: user.role, businessId: user.businessId }, business });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});


// GET /api/auth/stores (List registered businesses for Cashier dropdown)
router.get("/stores", async (req, res) => {
  try {
    const stores = await Business.find({}, "_id businessName").sort({ createdAt: -1 }).limit(50);
    res.json(stores);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

export default router;

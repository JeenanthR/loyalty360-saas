import { sendLoyaltyReceiptEmail } from "../services/receiptMailer.js";
import express from "express";
import Business from "../models/Business.js";
import CustomerAccount from "../models/CustomerAccount.js";
import Reward from "../models/Reward.js";
import Transaction from "../models/Transaction.js";
import { sendLoyaltyNotification } from "../services/messagingService.js";

const router = express.Router();

// 0. Get All Enrolled & Registered Customers for Logged-in Cashier / Business Store
router.get("/store-customers", async (req, res) => {
  try {
    const jwt = (await import("jsonwebtoken")).default;
    const { default: User } = await import("../models/User.js");

    let staffUser = req.user || null;
    const authHeader = req.headers.authorization || "";
    if (!staffUser && authHeader.startsWith("Bearer ")) {
      try {
        const decoded = jwt.verify(authHeader.slice(7), process.env.JWT_SECRET);
        staffUser = await User.findById(decoded.id);
      } catch {}
    }

    const rawQueryId = req.query.businessId && req.query.businessId !== "[object Object]" ? req.query.businessId : "";
    const lookupId = rawQueryId || staffUser?.businessId;
    let business = null;
    if (lookupId && String(lookupId).match(/^[0-9a-fA-F]{24}$/)) {
      business = await Business.findById(lookupId) || await Business.findOne({ owner: lookupId });
    }
    if (!business && staffUser) {
      business = await Business.findOne({ owner: staffUser._id }) || (staffUser.businessId ? await Business.findById(staffUser.businessId) : null);
    }
    if (!business && req.query.businessName) {
      business = await Business.findOne({ businessName: req.query.businessName.trim() });
    }
    if (!business) {
      business = await Business.findOne({ isActive: true }).sort({ createdAt: -1 });
      if (business && staffUser && !staffUser.businessId) {
        staffUser.businessId = business._id;
        await staffUser.save();
      }
    }
    if (!business) {
      return res.status(404).json({ success: false, message: "Store not found", customers: [] });
    }

    const customerMap = new Map();

    // Source 1: CustomerAccount enrollments for this business
    const accounts = await CustomerAccount.find({ business: business._id })
      .populate("customer", "name email phone isVerified")
      .sort({ updatedAt: -1 });

    for (const a of accounts) {
      if (a.customer && a.customer.email) {
        customerMap.set(a.customer.email.toLowerCase(), {
          _id: a.customer._id,
          name: a.customer.name || a.customer.email.split("@")[0],
          email: a.customer.email,
          phone: a.customer.phone || "",
          pointsBalance: a.pointsBalance || 0,
          enrolled: true
        });
      }
    }

    // Source 2: All signed-in customers on the platform (prioritizing current store)
    const allCustomerUsers = await User.find({ role: { $in: ["customer", "user"] } })
      .select("name email phone isVerified businessId")
      .sort({ createdAt: -1 });

    for (const u of allCustomerUsers) {
      const key = u.email.toLowerCase();
      if (!customerMap.has(key)) {
        customerMap.set(key, {
          _id: u._id,
          name: u.name || u.email.split("@")[0],
          email: u.email,
          phone: u.phone || "",
          pointsBalance: 0,
          enrolled: String(u.businessId || "") === String(business._id)
        });
      }
    }

    // Source 3: Any customer who has transacted with this business
    const txUsers = await Transaction.find({ business: business._id })
      .populate("customer", "name email phone");

    for (const t of txUsers) {
      if (t.customer && t.customer.email) {
        const key = t.customer.email.toLowerCase();
        if (!customerMap.has(key)) {
          customerMap.set(key, {
            _id: t.customer._id,
            name: t.customer.name || t.customer.email.split("@")[0],
            email: t.customer.email,
            phone: t.customer.phone || "",
            pointsBalance: 0,
            enrolled: true
          });
        }
      }
    }

    const customers = Array.from(customerMap.values());
    res.status(200).json({ success: true, businessName: business.businessName, customers });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message, customers: [] });
  }
});


// 1b. Business Owner pre-registers a Customer for their store
router.post("/register-customer", async (req, res) => {
  try {
    const { businessId, ownerId, name, email, phone } = req.body;
    const cleanEmail = email?.trim().toLowerCase();
    if (!name || !cleanEmail) {
      return res.status(400).json({ success: false, message: "Customer name and email are required." });
    }

    let resolvedBizId = businessId;
    if (!resolvedBizId && ownerId) {
      const biz = await Business.findOne({ owner: ownerId });
      if (biz) resolvedBizId = biz._id;
    }
    const business = resolvedBizId ? await Business.findById(resolvedBizId) : null;
    if (!business) {
      return res.status(404).json({ success: false, message: "Store business not found." });
    }

    const { default: User } = await import("../models/User.js");
    const { default: bcrypt } = await import("bcryptjs");

    let customerUser = await User.findOne({ email: cleanEmail });
    if (customerUser && customerUser.role !== "customer") {
      return res.status(400).json({ success: false, message: "This email belongs to a staff/business account." });
    }

    if (!customerUser) {
      const tempPass = await bcrypt.hash("Pending@" + Math.random().toString(36).slice(2, 10), 10);
      customerUser = await User.create({
        name: name.trim(),
        email: cleanEmail,
        password: tempPass,
        role: "customer",
        businessId: business._id,
        phone: phone || "",
        whatsappOptIn: true,
        isVerified: false,
        otpCode: null
      });
    } else if (!customerUser.businessId) {
      customerUser.businessId = business._id;
      if (phone) customerUser.phone = phone;
      await customerUser.save();
    }

    let account = await CustomerAccount.findOne({ customer: customerUser._id, business: business._id });
    if (!account) {
      account = await CustomerAccount.create({
        customer: customerUser._id,
        business: business._id,
        pointsBalance: 0,
        totalEarned: 0
      });
    }

    res.status(201).json({
      success: true,
      message: `Customer ${customerUser.name} (${cleanEmail}) registered to ${business.businessName}! They can now activate their account via Gmail OTP.`,
      customer: { id: customerUser._id, name: customerUser.name, email: customerUser.email, isVerified: customerUser.isVerified }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});


// 1. Get all active businesses
router.get("/businesses", async (req, res) => {
  try {
    const businesses = await Business.find({ isActive: true }).populate("owner", "name email");
    res.json({ success: true, businesses });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 2. Create a new Reward (Business Owner)
router.post("/rewards", async (req, res) => {
  try {
    const { businessId, title, description, pointsRequired } = req.body;

    if (!businessId || !title || !pointsRequired) {
      return res.status(400).json({ success: false, message: "businessId, title, and pointsRequired are required" });
    }

    const reward = await Reward.create({
      business: businessId,
      title,
      description,
      pointsRequired
    });

    res.status(201).json({ success: true, message: "Reward created!", reward });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 3. Get all Rewards for a Business
router.get("/rewards/:businessId", async (req, res) => {
  try {
    const rewards = await Reward.find({ $or: [{ business: req.params.businessId }, { businessId: req.params.businessId }] });
    res.json({ success: true, rewards });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 4. Earn Loyalty Points (Customer makes a purchase)
router.post("/earn", async (req, res) => {
  try {
    const jwt = (await import("jsonwebtoken")).default;
    const { default: User } = await import("../models/User.js");
    const { sendLoyaltyReceiptEmail } = await import("../services/receiptMailer.js");

    let { customerId, customerEmail, businessId, cashierId, amountSpent, note } = req.body;

    // Resolve staff user from Bearer token if available
    let staffUser = req.user || null;
    const authHeader = req.headers.authorization || "";
    if (!staffUser && authHeader.startsWith("Bearer ")) {
      try {
        const decoded = jwt.verify(authHeader.slice(7), process.env.JWT_SECRET);
        staffUser = await User.findById(decoded.id);
      } catch {}
    }
    if (!staffUser && cashierId) {
      staffUser = await User.findById(cashierId);
    }

    const lookupId = businessId || staffUser?.businessId || req.body?.ownerId;
    let business = null;
    if (lookupId && String(lookupId).match(/^[0-9a-fA-F]{24}$/)) {
      business = await Business.findById(lookupId) || await Business.findOne({ owner: lookupId });
    }
    if (!business && staffUser) {
      business = await Business.findOne({ owner: staffUser._id }) || await Business.findById(staffUser.businessId);
    }
    if (!business || !business.isActive) {
      return res.status(404).json({ success: false, message: "Business not found or inactive" });
    }

    let customerUser = customerId ? await User.findById(customerId) : null;
    if (!customerUser && customerEmail) {
      customerUser = await User.findOne({ email: customerEmail.trim().toLowerCase() });
    }
    if (!customerUser) {
      return res.status(404).json({ success: false, message: "Customer email not registered. Please ask Business Owner to register this customer first." });
    }

    const resolvedCustId = customerUser._id;
    const resolvedBizId = business._id;
    const pointsEarned = Math.floor(Number(amountSpent) / 1000);
    if (pointsEarned < 1) {
      return res.status(400).json({ success: false, message: "Minimum bill amount is Rs. 1,000 to earn 1 point." });
    }

    let account = await CustomerAccount.findOne({ customer: resolvedCustId, business: resolvedBizId });
    if (!account) {
      account = await CustomerAccount.create({
        customer: resolvedCustId,
        business: resolvedBizId,
        pointsBalance: pointsEarned,
        totalEarned: pointsEarned
      });
    } else {
      account.pointsBalance += pointsEarned;
      account.totalEarned += pointsEarned;
      await account.save();
    }

    const transaction = await Transaction.create({
      customer: resolvedCustId,
      business: resolvedBizId,
      type: "earn",
      points: pointsEarned,
      amountSpent: Number(amountSpent),
      note: note || "Purchase points earned"
    });

    const tier = account.pointsBalance >= 5000 ? "Platinum" : account.pointsBalance >= 1500 ? "Gold" : account.pointsBalance >= 500 ? "Silver" : "Bronze";

    await sendLoyaltyReceiptEmail({
      to: customerUser.email,
      customerName: customerUser.name,
      businessName: business.businessName,
      type: "earn",
      points: pointsEarned,
      amountSpent: Number(amountSpent),
      newBalance: account.pointsBalance,
      tier
    });

    const waNotif = await sendLoyaltyNotification({ billAmount: Number(amountSpent || 0), pointsDelta: `+${pointsEarned} PTS`, newBalance: account.pointsBalance,
      businessId: resolvedBizId,
      customerId: resolvedCustId,
      type: "purchase",
      billAmount: Number(amountSpent || 0),
      pointsDelta: `+${pointsEarned} PTS`,
      newBalance: account.pointsBalance,
      message: `Hi ${customerUser.name}! You earned ${pointsEarned} pts at ${business.businessName}. New balance: ${account.pointsBalance} pts.`
    });

    res.status(200).json({
      success: true,
      message: `+${pointsEarned} points added & E-Receipt sent to ${customerUser.email} (WhatsApp: ${waNotif?.status || "skipped"}${waNotif?.providerNote ? " - " + waNotif.providerNote.slice(0, 120) : ""})!`,
      whatsappStatus: waNotif?.status || "skipped",
      pointsEarned,
      amountSpent: Number(amountSpent),
      pointsBalance: account.pointsBalance,
      transaction
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 5. Redeem a Reward
router.post("/redeem", async (req, res) => {
  try {
    const jwt = (await import("jsonwebtoken")).default;
    const { default: User } = await import("../models/User.js");
    const { sendLoyaltyReceiptEmail } = await import("../services/receiptMailer.js");

    let { customerId, customerEmail, businessId, cashierId, rewardId } = req.body;

    let staffUser = req.user || null;
    const authHeader = req.headers.authorization || "";
    if (!staffUser && authHeader.startsWith("Bearer ")) {
      try {
        const decoded = jwt.verify(authHeader.slice(7), process.env.JWT_SECRET);
        staffUser = await User.findById(decoded.id);
      } catch {}
    }
    if (!staffUser && cashierId) {
      staffUser = await User.findById(cashierId);
    }

    const reward = await Reward.findById(rewardId);
    if (!reward || reward.isActive === false) {
      return res.status(404).json({ success: false, message: "Reward not available" });
    }

    const lookupId = businessId || staffUser?.businessId || reward.business || reward.businessId;
    const business = lookupId ? await Business.findById(lookupId) : null;
    if (!business) {
      return res.status(404).json({ success: false, message: "Business not found" });
    }

    let customerUser = customerId ? await User.findById(customerId) : null;
    if (!customerUser && customerEmail) {
      customerUser = await User.findOne({ email: customerEmail.trim().toLowerCase() });
    }
    if (!customerUser) {
      return res.status(404).json({ success: false, message: "Customer not found" });
    }

    const account = await CustomerAccount.findOne({ customer: customerUser._id, business: business._id });
    if (!account || account.pointsBalance < reward.pointsRequired) {
      return res.status(400).json({ success: false, message: "Insufficient loyalty points" });
    }

    account.pointsBalance -= reward.pointsRequired;
    account.totalRedeemed = (account.totalRedeemed || 0) + reward.pointsRequired;
    await account.save();

    const transaction = await Transaction.create({
      customer: customerUser._id,
      business: business._id,
      type: "redeem",
      points: reward.pointsRequired,
      reward: reward._id,
      note: `Redeemed: ${reward.title || reward.name}`
    });

    const tier = account.pointsBalance >= 5000 ? "Platinum" : account.pointsBalance >= 1500 ? "Gold" : account.pointsBalance >= 500 ? "Silver" : "Bronze";

    await sendLoyaltyReceiptEmail({
      to: customerUser.email,
      customerName: customerUser.name,
      businessName: business.businessName,
      type: "redeem",
      points: reward.pointsRequired,
      rewardTitle: reward.title || reward.name,
      newBalance: account.pointsBalance,
      tier
    });

    const waNotif = await sendLoyaltyNotification({
      businessId: business._id,
      customerId: customerUser._id,
      type: "redemption",
      billAmount: 0,
      pointsDelta: `-${reward.pointsRequired} PTS (${reward.title || reward.name})`,
      newBalance: account.pointsBalance,
      message: `Reward redeemed: "${reward.title || reward.name}" (-${reward.pointsRequired} pts). Remaining balance: ${account.pointsBalance} pts.`
    });

    res.status(200).json({
      success: true,
      message: `Redeemed "${reward.title || reward.name}" successfully!`,
      pointsBalance: account.pointsBalance,
      transaction
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 6a. Get Logged-in Customer Wallet, Enrolled Store & Store Rewards
router.get("/customer/me", async (req, res) => {
  try {
    const jwt = (await import("jsonwebtoken")).default;
    const { default: User } = await import("../models/User.js");

    let customerId = req.query.customerId || null;
    const authHeader = req.headers.authorization || "";
    if (!customerId && authHeader.startsWith("Bearer ")) {
      try {
        const decoded = jwt.verify(authHeader.slice(7), process.env.JWT_SECRET);
        customerId = decoded.id;
      } catch {}
    }

    if (!customerId) {
      return res.status(401).json({ success: false, message: "Unauthorized customer session" });
    }

    const user = await User.findById(customerId).populate("businessId", "businessName category");
    if (!user) {
      return res.status(404).json({ success: false, message: "Customer not found" });
    }

    if (user.businessId) {
      const bizId = user.businessId._id || user.businessId;
      const existingAcc = await CustomerAccount.findOne({ customer: user._id, business: bizId });
      if (!existingAcc) {
        await CustomerAccount.create({ customer: user._id, business: bizId, pointsBalance: 0, totalEarned: 0 });
      }
    }

    const accounts = await CustomerAccount.find({ customer: user._id }).populate("business", "businessName category");
    const bizIds = [
      ...new Set([
        ...(user.businessId ? [String(user.businessId._id || user.businessId)] : []),
        ...accounts.map((a) => String(a.business?._id || a.business)).filter(Boolean)
      ])
    ];

    const rewards = bizIds.length > 0
      ? await Reward.find({ $or: [{ business: { $in: bizIds } }, { businessId: { $in: bizIds } }], isActive: { $ne: false } }).populate("business", "businessName")
      : [];

    const transactions = await Transaction.find({ customer: user._id })
      .populate("business", "businessName")
      .populate("reward", "title")
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      enrolledBusiness: user.businessId || accounts[0]?.business || null,
      accounts,
      rewards,
      transactions
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 6. Get Customer Points Balance & Transaction History
router.get("/customer/:customerId", async (req, res) => {
  try {
    const accounts = await CustomerAccount.find({ customer: req.params.customerId }).populate("business", "businessName category");
    const transactions = await Transaction.find({ customer: req.params.customerId })
      .populate("business", "businessName")
      .populate("reward", "title")
      .sort({ createdAt: -1 });

    res.json({ success: true, accounts, transactions });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});


// DELETE /businesses/:id (Cascade delete company + owner + cashiers + tenant data)
router.delete("/businesses/:id", async (req, res) => {
  try {
    const bId = req.params.id;
    await Business.findByIdAndDelete(bId);
    await User.deleteMany({ businessId: bId });
    try { const { default: Reward } = await import("../models/Reward.js"); await Reward.deleteMany({ businessId: bId }); } catch {}
    try { const { default: LoyaltyAccount } = await import("../models/LoyaltyAccount.js"); await LoyaltyAccount.deleteMany({ businessId: bId }); } catch {}
    try { const { default: Transaction } = await import("../models/Transaction.js"); await Transaction.deleteMany({ businessId: bId }); } catch {}
    res.json({ message: "Company, owner, cashiers, and all tenant data permanently deleted." });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

export default router;

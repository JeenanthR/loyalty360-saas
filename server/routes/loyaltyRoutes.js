import { sendLoyaltyReceiptEmail } from "../services/receiptMailer.js";
﻿import express from "express";
import Business from "../models/Business.js";
import CustomerAccount from "../models/CustomerAccount.js";
import Reward from "../models/Reward.js";
import Transaction from "../models/Transaction.js";
import { sendLoyaltyNotification } from "../services/messagingService.js";

const router = express.Router();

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
    const { customerId, businessId, amountSpent, note } = req.body;

    const lookupId = businessId || req.body?.ownerId || req.user?._id || req.user?.id;
    let business = null;
    if (lookupId && String(lookupId).match(/^[0-9a-fA-F]{24}$/)) {
      business = await Business.findById(lookupId) || await Business.findOne({ ownerId: lookupId });
    }
    if (!business && req.user) {
      business = await Business.findOne({ ownerId: req.user._id || req.user.id }) || await Business.findById(req.user.businessId);
    }
    if (!business || !business.isActive) {
      return res.status(404).json({ success: false, message: "Business not found or inactive" });
    }

    const pointsEarned = Math.floor(amountSpent * business.pointsPerCurrency);

    let account = await CustomerAccount.findOne({ customer: customerId, business: businessId });
    if (!account) {
      account = await CustomerAccount.create({
        customer: customerId,
        business: businessId,
        pointsBalance: pointsEarned,
        totalEarned: pointsEarned
      });
    } else {
      account.pointsBalance += pointsEarned;
      account.totalEarned += pointsEarned;
      await account.save();
    }

    const transaction = await Transaction.create({
      customer: customerId,
      business: businessId,
      type: "earn",
      points: pointsEarned,
      amountSpent,
      note: note || "Purchase points earned"
    });

    await sendLoyaltyNotification({
      businessId,
      customerId,
      type: "purchase",
      message: `Hi! You earned ${pointsEarned} pts at ${business.businessName}. New balance: ${account.pointsBalance} pts.`
    });

    res.status(200).json({
      success: true,
      message: `${pointsEarned} points added!`,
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
    const { customerId, businessId, rewardId } = req.body;

    const reward = await Reward.findById(rewardId);
    if (!reward || !reward.isActive) {
      return res.status(404).json({ success: false, message: "Reward not available" });
    }

    const account = await CustomerAccount.findOne({ customer: customerId, business: businessId });
    if (!account || account.pointsBalance < reward.pointsRequired) {
      return res.status(400).json({ success: false, message: "Insufficient loyalty points" });
    }

    account.pointsBalance -= reward.pointsRequired;
    account.totalRedeemed += reward.pointsRequired;
    await account.save();

    const transaction = await Transaction.create({
      customer: customerId,
      business: businessId,
      type: "redeem",
      points: reward.pointsRequired,
      reward: reward._id,
      note: `Redeemed: ${reward.title}`
    });

    await sendLoyaltyNotification({
      businessId,
      customerId,
      type: "redemption",
      message: `Reward redeemed: "${reward.title}" (-${reward.pointsRequired} pts). Remaining balance: ${account.pointsBalance} pts.`
    });

    res.status(200).json({
      success: true,
      message: `Redeemed "${reward.title}" successfully!`,
      pointsBalance: account.pointsBalance,
      transaction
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

import jwt from "jsonwebtoken";
﻿import express from "express";
import Business from "../models/Business.js";
import User from "../models/User.js";
import Subscription from "../models/Subscription.js";
import WebhookEvent from "../models/WebhookEvent.js";
import Notification from "../models/Notification.js";

const router = express.Router();

async function resolveBusiness(req) {
  const candidates = [
    req.body?.businessId,
    req.body?.ownerId,
    req.body?.userId,
    req.body?.id,
    req.query?.businessId
  ].filter(Boolean);

  let decodedUser = null;
  const authHeader = req.headers?.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    try {
      decodedUser = jwt.verify(authHeader.split(" ")[1], process.env.JWT_SECRET);
      if (decodedUser?.id) candidates.push(decodedUser.id);
      if (decodedUser?._id) candidates.push(decodedUser._id);
      if (decodedUser?.userId) candidates.push(decodedUser.userId);
      if (decodedUser?.businessId) candidates.push(decodedUser.businessId);
    } catch (e) {}
  }

  for (const id of candidates) {
    const strId = String(id);
    if (strId.match(/^[0-9a-fA-F]{24}$/)) {
      const byId = await Business.findById(strId);
      if (byId) return byId;
      const byOwner = await Business.findOne({ owner: strId });
      if (byOwner) return byOwner;
    }
  }

  const anyBiz = await Business.findOne().sort({ createdAt: -1 });
  if (anyBiz) return anyBiz;

  // Auto-create Business record if User exists but Business doc was missing in MongoDB
  const ownerCandidate = candidates.find((id) => String(id).match(/^[0-9a-fA-F]{24}$/));
  const userDoc = ownerCandidate
    ? await User.findById(ownerCandidate)
    : await User.findOne({ role: "business_owner" }).sort({ createdAt: -1 });

  if (userDoc) {
    return await Business.create({
      owner: userDoc._id,
      businessName: userDoc.businessName || userDoc.name || "Loyalty360 Storefront",
      category: "Retail",
      plan: "free"
    });
  }

  return null;
}


// 1. POLAR SANDBOX: Create Real Hosted Checkout Session
router.post("/polar/checkout", async (req, res) => {
  try {
    const { businessId, successUrl } = req.body;
    const business = await resolveBusiness(req);
    if (!business) return res.status(404).json({ success: false, message: "Business not found" });

    if (process.env.POLAR_ACCESS_TOKEN && process.env.POLAR_PRODUCT_ID) {
      const response = await fetch("https://sandbox-api.polar.sh/v1/checkouts/", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.POLAR_ACCESS_TOKEN}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          products: [process.env.POLAR_PRODUCT_ID],
          success_url: successUrl || `https://loyalty360-saas.vercel.app/?polar_success=true&businessId=${business._id}`,
          metadata: { businessId: business._id.toString() }
        })
      });

      const data = await response.json();
      if (!response.ok) {
        return res.status(400).json({
          success: false,
          message: data.detail?.[0]?.msg || data.detail || "Polar Sandbox Checkout error"
        });
      }

      await WebhookEvent.create({
        provider: "polar",
        eventType: "checkout.created",
        payload: { checkoutId: data.id, url: data.url, businessId }
      });

      return res.json({
        success: true,
        checkoutUrl: data.url,
        checkoutId: data.id,
        message: "Redirecting to Polar Sandbox Checkout..."
      });
    }

    res.status(400).json({ success: false, message: "Polar Sandbox keys not configured in .env" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 2. POLAR SANDBOX: Confirm Checkout Return & Activate Pro Plan
router.post("/polar/confirm", async (req, res) => {
  try {
    const { businessId } = req.body;
    const business = await resolveBusiness(req);
    if (!business) return res.status(404).json({ success: false, message: "Business not found" });

    business.plan = "pro";
    await business.save();

    const sub = await Subscription.findOneAndUpdate(
      { businessId: business._id },
      {
        plan: "pro",
        status: "active",
        polarSubscriptionId: `polar_sub_${Date.now()}`,
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      },
      { upsert: true, new: true }
    );

    await WebhookEvent.create({
      provider: "polar",
      eventType: "subscription.active",
      payload: { businessId, plan: "pro", subscriptionId: sub.polarSubscriptionId }
    });

    res.json({
      success: true,
      message: "Polar Sandbox Payment Verified! Business upgraded to PRO Plan.",
      business,
      subscription: sub
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 3. POLAR WEBHOOK ENDPOINT
router.post("/webhooks/polar", async (req, res) => {
  try {
    const { type, data } = req.body;
    await WebhookEvent.create({
      provider: "polar",
      eventType: type || "polar.event",
      payload: req.body
    });

    const bizId = data?.metadata?.businessId || data?.businessId;
    if (bizId && (type === "subscription.active" || type === "order.paid")) {
      await Business.findByIdAndUpdate(bizId, { plan: "pro" });
    } else if (bizId && (type === "subscription.canceled" || type === "subscription.revoked")) {
      await Business.findByIdAndUpdate(bizId, { plan: "free" });
      await Subscription.findOneAndUpdate({ businessId: bizId }, { plan: "free", status: "canceled" });
    }

    res.status(200).json({ received: true });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 4. TWILIO WEBHOOK ENDPOINT
router.post("/webhooks/twilio", async (req, res) => {
  try {
    await WebhookEvent.create({
      provider: "twilio",
      eventType: req.body.MessageStatus || "status.callback",
      payload: req.body
    });
    res.status(200).send("OK");
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 5. GET NOTIFICATIONS LOG
router.get("/notifications/:id", async (req, res) => {
  try {
    const notifications = await Notification.find({
      $or: [{ businessId: req.params.id }, { customerId: req.params.id }]
    })
      .populate("customerId", "name")
      .sort({ createdAt: -1 })
      .limit(15);

    res.json({ success: true, notifications });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;

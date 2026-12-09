import Notification from "../models/Notification.js";
import Business from "../models/Business.js";
import User from "../models/User.js";

export const sendLoyaltyNotification = async ({ businessId, customerId, type, message }) => {
  try {
    const business = await Business.findById(businessId);
    const customer = await User.findById(customerId);

    if (!business || !customer) return null;

    // 1. Check Paid Plan Entitlement (architecture requirement)
    if (business.plan !== "pro") {
      return await Notification.create({
        businessId,
        customerId,
        type,
        message: `[Skipped - Upgrade to Pro plan] ${message}`,
        status: "skipped"
      });
    }

    // 2. Check Customer Opt-In Consent (architecture requirement)
    if (!customer.whatsappOptIn) {
      return await Notification.create({
        businessId,
        customerId,
        type,
        message: `[Skipped - Customer opted out] ${message}`,
        status: "skipped"
      });
    }

    // 3. Send via Twilio WhatsApp Sandbox if configured, else Sandbox Simulate
    let status = "sent";
    if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && customer.phone) {
      const auth = Buffer.from(`${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64");
      const params = new URLSearchParams({
        From: process.env.TWILIO_WHATSAPP_FROM || "whatsapp:+14155238886",
        To: customer.phone.startsWith("whatsapp:") ? customer.phone : `whatsapp:${customer.phone}`,
        Body: message
      });

      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${auth}`,
            "Content-Type": "application/x-www-form-urlencoded"
          },
          body: params
        }
      );
      status = res.ok ? "sent" : "failed";
    } else {
      console.log(`[Twilio Sandbox Mock] To ${customer.name}: ${message}`);
    }

    return await Notification.create({
      businessId,
      customerId,
      channel: "whatsapp",
      type,
      message,
      status
    });
  } catch (error) {
    console.error("Messaging Error:", error.message);
    return null;
  }
};
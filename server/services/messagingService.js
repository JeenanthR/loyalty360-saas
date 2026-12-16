import Notification from "../models/Notification.js";
import Business from "../models/Business.js";
import User from "../models/User.js";

const formatWhatsAppPhone = (raw) => {
  if (!raw) return "";
  let cleaned = String(raw).replace(/[^\d+]/g, "");
  if (cleaned.startsWith("0") && cleaned.length === 10) {
    cleaned = "+94" + cleaned.slice(1);
  } else if (!cleaned.startsWith("+")) {
    cleaned = "+" + cleaned;
  }
  return cleaned;
};

export const sendLoyaltyNotification = async ({ businessId, customerId, type, message }) => {
  try {
    const business = await Business.findById(businessId);
    const customer = await User.findById(customerId);
    if (!business || !customer) return null;

    if (customer.whatsappOptIn === false) {
      return await Notification.create({
        businessId,
        customerId,
        channel: "whatsapp",
        type,
        message: `[Skipped - Customer opted out] ${message}`,
        status: "skipped"
      });
    }

    const phone = formatWhatsAppPhone(customer.phone);
    let status = "sandbox_logged";
    let providerNote = "";

    // 1. Twilio WhatsApp Sandbox / Cloud
    if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && phone) {
      const auth = Buffer.from(`${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64");
      const params = new URLSearchParams({
        From: process.env.TWILIO_WHATSAPP_FROM || "whatsapp:+14155238886",
        To: `whatsapp:${phone}`,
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
      if (!res.ok) providerNote = await res.text();
    }
    // 2. CallMeBot Instant Free WhatsApp API
    else if (process.env.CALLMEBOT_API_KEY && phone) {
      const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(phone)}&text=${encodeURIComponent(message)}&apikey=${encodeURIComponent(process.env.CALLMEBOT_API_KEY)}`;
      const res = await fetch(url);
      status = res.ok ? "sent" : "failed";
    } else {
      console.log(`[WhatsApp Sandbox Log] To ${customer.name} (${phone || "No phone"}): ${message}`);
    }

    if (providerNote) console.error("WhatsApp Provider Error:", providerNote);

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

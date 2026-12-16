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

export const sendLoyaltyNotification = async ({ businessId, customerId, type, message, billAmount = 0, pointsDelta = 0, newBalance = 0 }) => {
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
        message: "[Skipped - Customer opted out] " + message,
        status: "skipped"
      });
    }

    const phone = formatWhatsAppPhone(customer.phone);
    const digitsOnly = phone.replace(/[^\d]/g, "");
    let status = "sandbox_logged";
    let providerNote = "";

    if (process.env.META_WA_TOKEN && process.env.META_WA_PHONE_ID && digitsOnly) {
      const url = "https://graph.facebook.com/v21.0/" + process.env.META_WA_PHONE_ID.trim() + "/messages";
      const headers = {
        Authorization: "Bearer " + process.env.META_WA_TOKEN.trim(),
        "Content-Type": "application/json"
      };

      const receiptText = [
        "*" + (business.businessName || "Loyalty360") + " E-Receipt*",
        "Hi " + (customer.name || "Member") + ",",
        "- Bill Amount: *Rs. " + Number(billAmount || 0).toLocaleString() + "*",
        "- Points Activity: *" + (pointsDelta || message) + "*",
        "- Updated Balance: *" + (newBalance || 0) + " PTS*",
        "Thank you for shopping with us!"
      ].join("\n");

      // 1. Send rich custom receipt text first (instant delivery, no template hold)
      let res = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: digitsOnly,
          type: "text",
          text: { body: receiptText }
        })
      });

      // 2. Fallback to utility template if outside 24h window
      if (!res.ok) {
        res = await fetch(url, {
          method: "POST",
          headers,
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: digitsOnly,
            type: "template",
            template: {
              name: "loyalty_bill_receipt",
              language: { code: "en_US" },
              components: [
                {
                  type: "body",
                  parameters: [
                    { type: "text", text: String(customer.name || "Member") },
                    { type: "text", text: String(business.businessName || "Loyalty360 Store") },
                    { type: "text", text: String(Number(billAmount || 0).toLocaleString()) },
                    { type: "text", text: String(pointsDelta || message) },
                    { type: "text", text: String(newBalance || 0) }
                  ]
                }
              ]
            }
          })
        });
      }

      // 3. Final fallback to hello_world
      if (!res.ok) {
        res = await fetch(url, {
          method: "POST",
          headers,
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: digitsOnly,
            type: "template",
            template: { name: "hello_world", language: { code: "en_US" } }
          })
        });
      }

      status = res.ok ? "sent" : "failed";
      if (!res.ok) providerNote = await res.text();
    }

    if (providerNote) console.error("Meta WhatsApp API Error:", providerNote);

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

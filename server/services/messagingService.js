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
    if (!business || !customer) {
      console.error("WA Skip: Missing business or customer", { businessId, customerId });
      return null;
    }

    const phone = formatWhatsAppPhone(customer.phone);
    const digitsOnly = phone.replace(/[^\d]/g, "");
    let status = "sandbox_logged";
    let providerNote = "";

    const waToken = (process.env.META_WA_TOKEN || "").trim();
    const waPhoneId = (process.env.META_WA_PHONE_ID || "").trim();

    if (!waToken || !waPhoneId) {
      console.error("WA Skip: META_WA_TOKEN or META_WA_PHONE_ID missing in Vercel Env!");
    } else if (!digitsOnly) {
      console.error("WA Skip: Customer has no phone number", customer.email);
    } else {
      const url = "https://graph.facebook.com/v21.0/" + waPhoneId + "/messages";
      const headers = {
        Authorization: "Bearer " + waToken,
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

      let res = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: digitsOnly,
          type: "template", template: { name: "hello_world", language: { code: "en_US" } }
        })
      });

      if (!res.ok) {
        providerNote = await res.text();
        console.error("Meta WA Text Error:", providerNote);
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

    if (providerNote) console.error("Meta WhatsApp API Final Error:", providerNote);

    const doc = await Notification.create({
      businessId,
      customerId,
      channel: "whatsapp",
      type,
      message,
      status
    });
    return { ...doc.toObject(), providerNote };
  } catch (error) {
    console.error("Messaging Error:", error.message);
    return null;
  }
};

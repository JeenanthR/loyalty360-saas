import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    businessId: { type: mongoose.Schema.Types.ObjectId, ref: "Business", required: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    channel: { type: String, enum: ["whatsapp", "sms"], default: "whatsapp" },
    type: { type: String, enum: ["welcome", "purchase", "redemption"], required: true },
    message: { type: String, required: true },
    status: { type: String, enum: ["sent", "delivered", "failed", "skipped"], default: "sent" }
  },
  { timestamps: true }
);

export default mongoose.model("Notification", notificationSchema);
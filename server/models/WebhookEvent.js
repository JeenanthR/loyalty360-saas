import mongoose from "mongoose";

const webhookEventSchema = new mongoose.Schema(
  {
    provider: { type: String, enum: ["polar", "twilio"], required: true },
    eventType: { type: String, required: true },
    payload: { type: Object, required: true },
    processed: { type: Boolean, default: true }
  },
  { timestamps: true }
);

export default mongoose.model("WebhookEvent", webhookEventSchema);
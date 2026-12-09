import mongoose from "mongoose";

const subscriptionSchema = new mongoose.Schema(
  {
    businessId: { type: mongoose.Schema.Types.ObjectId, ref: "Business", required: true },
    polarSubscriptionId: { type: String, default: "" },
    plan: { type: String, enum: ["free", "pro"], default: "free" },
    status: { type: String, enum: ["active", "canceled", "past_due"], default: "active" },
    currentPeriodEnd: { type: Date }
  },
  { timestamps: true }
);

export default mongoose.model("Subscription", subscriptionSchema);
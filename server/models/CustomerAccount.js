import mongoose from "mongoose";

const customerAccountSchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    business: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Business",
      required: true
    },
    pointsBalance: {
      type: Number,
      default: 0,
      min: 0
    },
    totalEarned: {
      type: Number,
      default: 0
    },
    totalRedeemed: {
      type: Number,
      default: 0
    }
  },
  { timestamps: true }
);

// Ensure one loyalty account per customer per business
customerAccountSchema.index({ customer: 1, business: 1 }, { unique: true });

const CustomerAccount = mongoose.model("CustomerAccount", customerAccountSchema);
export default CustomerAccount;
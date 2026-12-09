import mongoose from "mongoose";

const transactionSchema = new mongoose.Schema(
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
    type: {
      type: String,
      enum: ["earn", "redeem"],
      required: true
    },
    points: {
      type: Number,
      required: true,
      min: 1
    },
    amountSpent: {
      type: Number,
      default: 0
    },
    reward: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Reward",
      default: null
    },
    note: {
      type: String,
      trim: true
    }
  },
  { timestamps: true }
);

const Transaction = mongoose.model("Transaction", transactionSchema);
export default Transaction;
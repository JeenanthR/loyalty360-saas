import mongoose from "mongoose";

const businessSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    businessName: { type: String, required: true, trim: true },
    category: { type: String, default: "Retail" },
    pointsPerCurrency: { type: Number, default: 1 },
    isActive: { type: Boolean, default: true },
    plan: { type: String, enum: ["free", "pro"], default: "free" }
  },
  { timestamps: true }
);

const Business = mongoose.model("Business", businessSchema);
export default Business;
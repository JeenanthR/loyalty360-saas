import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  role: { type: String, enum: ["admin", "business", "cashier", "customer"], default: "customer" },
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: "Business", default: null },
  phone: { type: String, default: "" },
  whatsappOptIn: { type: Boolean, default: true },
  isVerified: { type: Boolean, default: false },
  otpCode: { type: String, default: null },
  otpExpires: { type: Date, default: null }
}, { timestamps: true });

export default mongoose.model("User", userSchema);
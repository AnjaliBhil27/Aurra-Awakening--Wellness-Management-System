import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    planId: { type: mongoose.Schema.Types.ObjectId, ref: "Plan", required: true },
    amount: { type: Number, required: true },
    paymentId: { type: String, required: true, unique: true },
    transactionId: { type: String, default: "" },
    status: {
      type: String,
      enum: ["pending", "processing", "successful", "failed", "cancelled", "refunded"],
      default: "pending",
    },
    paymentDate: { type: Date },
    creditsGranted: { type: Boolean, default: false }, // session days were added to the user for this payment (once only)
    // Method chosen at checkout. "mode" records whether this was a real gateway
    // transaction or the development-only mock flow.
    paymentMethod: { type: String, enum: ["upi", "credit_card", "debit_card", "net_banking", ""], default: "" },
    mode: { type: String, enum: ["mock", "gateway"], default: "mock" },
    gatewayOrderId: { type: String, default: "" }, // Razorpay order id (gateway mode only)
  },
  { timestamps: true }
);

export default mongoose.model("Payment", paymentSchema);

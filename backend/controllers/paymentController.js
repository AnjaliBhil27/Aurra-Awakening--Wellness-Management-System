import crypto from "crypto";
import { nanoid } from "nanoid";
import Payment from "../models/Payment.js";
import Plan from "../models/Plan.js";
import User from "../models/User.js";
import Notification from "../models/Notification.js";
import { withLocks } from "../utils/locks.js";

// NOTE: payment is deliberately independent of the trainer request. A pending or rejected request never blocks
// create-order or verify, and a successful payment is never reset or repeated because the user changes trainer.
// Only a suspended account cannot pay.
const ACCOUNT_SUSPENDED = { code: "ACCOUNT_SUSPENDED", message: "Your account is suspended. Please contact support." };
const isSuspended = async (userId) => {
  const u = await User.findById(userId).select("accountStatus");
  return u?.accountStatus === "suspended";
};

const PAYMENT_METHODS = ["upi", "credit_card", "debit_card", "net_banking"];
// No gateway SDK is wired up in this project yet. Until RAZORPAY_KEY_ID/SECRET are
// set AND the gateway calls below are implemented, every payment is a DEV-ONLY MOCK.
const gatewayConfigured = () => !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

// STEP 1: Create a payment order/intent.
// In production, this calls Razorpay's orders.create API and returns an order_id
// for the frontend Razorpay checkout widget. Here we simulate that order creation.
export const createPaymentOrder = async (req, res) => {
  try {
    const { planId } = req.body;
    const userId = req.user.id;
    if (await isSuspended(userId)) return res.status(403).json(ACCOUNT_SUSPENDED);
    if (!/^[a-f\d]{24}$/i.test(String(planId || ""))) return res.status(400).json({ message: "Please choose a plan" });

    const plan = await Plan.findById(planId);
    if (!plan || plan.status !== "active") {
      return res.status(404).json({ message: "Plan not available" });
    }
    const buyer = await User.findById(userId).select("modality");
    if (plan.modality && plan.modality !== "All" && buyer && plan.modality !== buyer.modality) {
      return res.status(400).json({ message: `This plan is only available for ${plan.modality}` });
    }

    const mode = gatewayConfigured() ? "gateway" : "mock";
    // Resume: reuse the open order for the same plan (and mode) so repeated clicks / a page refresh never create duplicates.
    let payment = await Payment.findOne({ userId, planId, status: { $in: ["pending", "failed"] }, mode });
    // The price is always the plan's current price from the database - never anything sent by the browser.
    if (!payment) {
      payment = await Payment.create({
        userId, planId, amount: plan.price, paymentId: `PAY-${nanoid(10).toUpperCase()}`, status: "pending", mode,
      });
    } else if (payment.amount !== plan.price) {
      payment.amount = plan.price;
      payment.gatewayOrderId = "";
      await payment.save();
    }

    let order = { id: `order_${payment.paymentId}`, amount: Math.round(plan.price * 100), currency: "INR" };
    if (mode === "gateway") {
      if (!payment.gatewayOrderId) {
        const r = await fetch("https://api.razorpay.com/v1/orders", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Basic " + Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64"),
          },
          body: JSON.stringify({ amount: order.amount, currency: "INR", receipt: payment.paymentId }),
        });
        const data = await r.json().catch(() => ({}));
        if (!r.ok || !data.id) return res.status(502).json({ message: "The payment gateway could not create your order. Please try again." });
        payment.gatewayOrderId = data.id;
        await payment.save();
      }
      order = { id: payment.gatewayOrderId, amount: order.amount, currency: "INR" };
    }

    await User.updateOne({ _id: userId, accountStatus: { $ne: "active" } }, { paymentStatus: "pending" });

    res.status(201).json({
      payment, order, mode,
      gatewayConfigured: gatewayConfigured(),
      keyId: mode === "gateway" ? process.env.RAZORPAY_KEY_ID : undefined, // public key id only; the secret never leaves the server
    });
  } catch (err) {
    res.status(500).json({ message: "Could not create payment order", error: err.message });
  }
};

// The user closed the payment window / chose to cancel. Nothing is activated; they can start again from the same plan.
export const cancelPayment = async (req, res) => {
  try {
    const { paymentId } = req.body;
    const p = await Payment.findOneAndUpdate(
      { paymentId, userId: req.user.id, status: { $in: ["pending", "failed"] } },
      { $set: { status: "cancelled" } },
      { new: true }
    );
    if (!p) return res.status(409).json({ message: "This payment can no longer be cancelled" });
    await User.updateOne({ _id: req.user.id, accountStatus: { $ne: "active" } }, { paymentStatus: "failed" });
    res.json({ message: "Payment cancelled. You can try again any time.", payment: p });
  } catch (err) {
    res.status(500).json({ message: "Could not cancel payment", error: err.message });
  }
};

// STEP 2: Verify payment SERVER-SIDE. Never trust a frontend "success" callback alone.
// In production this verifies the Razorpay signature using HMAC SHA256 with the key secret:
//   const body = order_id + "|" + payment_id;
//   const expectedSignature = crypto.createHmac("sha256", RAZORPAY_KEY_SECRET).update(body).digest("hex");
//   if (expectedSignature !== signature) -> reject
// This demo verifies against our own stored Payment record instead of a live gateway.
export const verifyPayment = (req, res) =>
  // Serialise verification per payment; the DB-level claims below remain the final guard.
  withLocks([`payment:${req.body?.paymentId}`], () => verifyPaymentOnce(req, res));

const verifyPaymentOnce = async (req, res) => {
  try {
    const { paymentId, paymentMethod, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    const userId = req.user.id;
    if (await isSuspended(userId)) return res.status(403).json(ACCOUNT_SUSPENDED);

    const existing = await Payment.findOne({ paymentId, userId });
    if (!existing) return res.status(404).json({ message: "Payment record not found" });

    if (existing.status === "successful") {
      return res.json({ message: "Already verified", payment: existing });
    }
    if (existing.status === "cancelled") return res.status(409).json({ message: "This payment was cancelled. Please start a new payment." });
    if (existing.mode === "mock" && !PAYMENT_METHODS.includes(paymentMethod)) {
      return res.status(400).json({ message: "Please select a valid payment method" });
    }
    // Gateway mode: the outcome is decided ONLY by the HMAC signature Razorpay produced with the secret key.
    // The browser's own "success" callback is never trusted.
    if (existing.mode === "gateway") {
      const expected = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET || "")
        .update(`${existing.gatewayOrderId}|${razorpay_payment_id}`).digest("hex");
      const given = Buffer.from(String(razorpay_signature || ""));
      const want = Buffer.from(expected);
      const valid = razorpay_order_id === existing.gatewayOrderId && given.length === want.length && crypto.timingSafeEqual(given, want);
      if (!valid) {
        await Payment.updateOne({ _id: existing._id, status: { $in: ["pending", "failed"] } }, { $set: { status: "failed" } });
        await User.updateOne({ _id: userId, accountStatus: { $ne: "active" } }, { paymentStatus: "failed" });
        return res.status(400).json({ message: "We could not verify your payment. You have not been charged for an activation; please try again." });
      }
    }

    // An unpaid user may switch trainer (and so modality) while an order is open: never complete a payment for a
    // plan that no longer matches their modality. Nothing is charged or changed; they just pick the matching plan.
    const [orderPlan, buyer] = await Promise.all([Plan.findById(existing.planId), User.findById(userId).select("modality")]);
    if (orderPlan?.modality && orderPlan.modality !== "All" && buyer && orderPlan.modality !== buyer.modality) {
      return res.status(400).json({ message: `This plan is only available for ${orderPlan.modality}. Please choose a ${buyer.modality} plan.` });
    }

    // Atomically claim the payment: only ONE concurrent verify request can move it to
    // "processing", so credits can never be granted twice for the same payment.
    const payment = await Payment.findOneAndUpdate(
      { $or: [
        { paymentId, userId, status: { $in: ["pending", "failed"] } },
        // a verification that died half-way never leaves the payment stuck: reclaim it after 2 minutes
        { paymentId, userId, status: "processing", updatedAt: { $lt: new Date(Date.now() - 120000) } },
      ] },
      { $set: { status: "processing", ...(existing.mode === "mock" ? { paymentMethod } : { paymentMethod: PAYMENT_METHODS.includes(paymentMethod) ? paymentMethod : "" }) } },
      { new: true }
    );
    if (!payment) {
      return res.status(409).json({ message: "Payment already being processed" });
    }

    // DEV-ONLY MOCK: no real money moves. The client can no longer choose the outcome.
    const finalStatus = "successful"; // gateway mode only reaches here after the signature check above

    payment.status = finalStatus;
    payment.transactionId = payment.mode === "gateway" ? razorpay_payment_id : `MOCK-${nanoid(8).toUpperCase()}`;
    payment.paymentDate = new Date();
    await payment.save();

    if (finalStatus === "successful") {
      const plan = await Plan.findById(payment.planId);
      // Credits are granted for a payment exactly once, even if verification is replayed.
      const grant = await Payment.updateOne({ _id: payment._id, creditsGranted: { $ne: true } }, { $set: { creditsGranted: true } });
      if (!grant.modifiedCount) return res.json({ message: "Already verified", payment });
      // Day-based package: credits are added to the user's balance and never expire by
      // calendar days. An expiry date is only set if the Admin configured validityDays.
      // Unused credits carry over; a fully-used balance starts a fresh package.
      const validTill = plan.validityDays > 0 ? new Date(Date.now() + plan.validityDays * 86400000) : null;
      // Plain atomic updates with an optimistic check (the update only applies if the balance is
      // still what we read), retried on conflict. Works on every MongoDB version.
      for (let attempt = 0; attempt < 5; attempt++) {
        const cur = await User.findById(userId).select("sessionsIncluded sessionsUsed accountStatus");
        const included = cur.sessionsIncluded || 0;
        const used = cur.sessionsUsed || 0;
        const hasBalance = included - used > 0;
        const set = {
          sessionsIncluded: hasBalance ? included + plan.sessionCount : plan.sessionCount,
          sessionsUsed: hasBalance ? used : 0,
          paymentStatus: "successful",
          activePlanId: plan._id,
          planPurchaseDate: new Date(),
        };
        if (cur.accountStatus === "pending_payment") set.accountStatus = "active";
        const update = { $set: set };
        if (validTill) set.planValidTill = validTill; else update.$unset = { planValidTill: 1 };
        const res = await User.updateOne(
          { _id: userId, sessionsIncluded: cur.sessionsIncluded, sessionsUsed: cur.sessionsUsed },
          update
        );
        if (res.matchedCount) break;
        if (attempt === 4) throw new Error("Could not apply plan credits, please retry");
      }
      await Notification.create({
        recipientId: userId,
        recipientRole: "user",
        title: "Payment Successful",
        message: `Your payment for ${plan.name} was successful. ${plan.sessionCount} session day${plan.sessionCount === 1 ? "" : "s"} have been added to your account.`,
        type: "payment_success",
      });
    } else {
      await User.findByIdAndUpdate(userId, { paymentStatus: "failed" });
      await Notification.create({
        recipientId: userId,
        recipientRole: "user",
        title: "Payment Failed",
        message: "Your payment could not be processed. Please try again.",
        type: "payment_failed",
      });
    }

    res.json({ message: `Payment ${finalStatus}`, payment, mode: payment.mode });
  } catch (err) {
    res.status(500).json({ message: "Verification failed", error: err.message });
  }
};

export const getMyPayments = async (req, res) => {
  const payments = await Payment.find({ userId: req.user.id }).populate("planId").sort({ createdAt: -1 });
  res.json(payments);
};

export const getAllPayments = async (req, res) => {
  const payments = await Payment.find().populate("userId planId").sort({ createdAt: -1 });
  res.json(payments);
};

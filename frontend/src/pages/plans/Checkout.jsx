import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../../api/axios.js";
import { useAuth } from "../../context/AuthContext.jsx";
import JourneyProgress from "../../components/JourneyProgress.jsx";
import TrainerAvatar from "../../components/TrainerAvatar.jsx";

const Svg = ({ d, className = "w-6 h-6" }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d={d} />
  </svg>
);

const METHODS = [
  { key: "upi", label: "UPI", hint: "Google Pay, PhonePe, Paytm & more", d: "M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM11 18h2" },
  { key: "credit_card", label: "Credit Card", hint: "Visa, Mastercard, RuPay, Amex", d: "M3 6h18v12H3V6zm0 4h18M7 15h4" },
  { key: "debit_card", label: "Debit Card", hint: "All major bank debit cards", d: "M3 6h18v12H3V6zm0 4h18M7 15h2M12 15h2" },
  { key: "net_banking", label: "Net Banking", hint: "Pay directly from your bank account", d: "M3 10l9-6 9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 20h18" },
];

const loadRazorpay = () => new Promise((resolve, reject) => {
  if (window.Razorpay) return resolve(window.Razorpay);
  const el = document.createElement("script");
  el.src = "https://checkout.razorpay.com/v1/checkout.js";
  el.onload = () => resolve(window.Razorpay);
  el.onerror = () => reject(new Error("Could not load the payment window"));
  document.body.appendChild(el);
});

// Step 4: Payment. The amount shown is the plan's price from the database; success is decided by the server
// (POST /payments/verify), never by this page. Only after the server confirms does the user go to the Login page.
export default function Checkout() {
  const { planId } = useParams();
  const [plan, setPlan] = useState(null);
  const [trainer, setTrainer] = useState(null);
  const [modality, setModality] = useState("");
  const [payment, setPayment] = useState(null);
  const [orderInfo, setOrderInfo] = useState(null); // { mode, order, keyId }
  const [method, setMethod] = useState("");
  const [status, setStatus] = useState("idle"); // idle, processing, successful
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);
  const navigate = useNavigate();
  const { logout, auth } = useAuth();

  useEffect(() => {
    api.get(`/plans/${planId}`).then((res) => setPlan(res.data)).catch(() => setError("Could not load this plan."));
    api.get("/users/me/trainer-request").then((r) => { setTrainer(r.data.trainer); setModality(r.data.modality); }).catch(() => {});
  }, [planId]);

  const startPayment = async () => {
    if (starting) return;
    setError("");
    setStarting(true);
    try {
      const { data } = await api.post("/payments/create-order", { planId });
      setPayment(data.payment);
      setOrderInfo({ mode: data.mode, order: data.order, keyId: data.keyId });
    } catch (err) {
      setError(err.response?.status && err.response.status < 500 && err.response.data?.message ? err.response.data.message : "Could not start payment. Please try again.");
    } finally {
      setStarting(false);
    }
  };

  const succeed = () => {
    setStatus("successful");
    // Payment is verified and the account is active. The user now logs in with their own credentials.
    setTimeout(() => {
      logout();
      navigate("/login", { replace: true, state: { paymentSuccess: true } });
    }, 2500);
  };

  const verify = async (body) => {
    try {
      const { data } = await api.post("/payments/verify", { paymentId: payment.paymentId, ...body });
      if (data.payment.status === "successful") succeed();
      else { setStatus("idle"); setError("Payment was not completed. Please try again."); }
    } catch (err) {
      setStatus("idle");
      setError(err.response?.status && err.response.status < 500 && err.response.data?.message ? err.response.data.message : "We could not verify your payment. Please try again; you will not need to register again.");
    }
  };

  const cancel = async () => {
    try { await api.post("/payments/cancel", { paymentId: payment.paymentId }); } catch (e) { /* the order simply stays open and can be resumed */ }
    setPayment(null); setOrderInfo(null); setMethod(""); setStatus("idle");
    setError("Payment cancelled. You can try again whenever you're ready.");
  };

  const confirmPayment = async () => {
    if (status === "processing" || !payment) return;
    setError("");
    if (orderInfo?.mode === "gateway") {
      setStatus("processing");
      try {
        const Razorpay = await loadRazorpay();
        const rzp = new Razorpay({
          key: orderInfo.keyId, amount: orderInfo.order.amount, currency: orderInfo.order.currency, order_id: orderInfo.order.id,
          name: "AURRA Awakening", description: plan.name,
          prefill: { name: auth?.profile?.fullName, email: auth?.profile?.email },
          handler: (r) => verify({ razorpay_order_id: r.razorpay_order_id, razorpay_payment_id: r.razorpay_payment_id, razorpay_signature: r.razorpay_signature }),
          modal: { ondismiss: () => setStatus((s) => (s === "processing" ? "idle" : s)) },
        });
        rzp.on("payment.failed", () => { setStatus("idle"); setError("Your payment failed. Please try again."); });
        rzp.open();
      } catch (e) {
        setStatus("idle");
        setError(e.message || "Could not open the payment window.");
      }
      return;
    }
    if (!method) return;
    setStatus("processing");
    await verify({ paymentMethod: method });
  };

  if (!plan) return <div className="section text-center text-teal-900/60">{error || "Loading..."}</div>;

  if (status === "successful") {
    return (
      <div className="section max-w-xl">
        <JourneyProgress current={4} className="mb-8" />
        <div className="card text-center space-y-3 !py-12">
          <div className="w-16 h-16 mx-auto rounded-full bg-sage-100 text-sage-600 flex items-center justify-center">
            <Svg d="M5 13l4 4L19 7" className="w-8 h-8" />
          </div>
          <h2 className="text-3xl text-teal-900">Registration & Payment Complete!</h2>
          <p className="text-teal-900/70">Your subscription to {plan.name} has been activated.</p>
          <p className="text-xs text-teal-900/50">Taking you to the Login page. Please log in with your registered credentials to open your dashboard...</p>
        </div>
      </div>
    );
  }

  const gateway = orderInfo?.mode === "gateway";

  return (
    <div className="section max-w-xl">
      <JourneyProgress current={3} className="mb-8" />
      <h2 className="text-3xl text-teal-900 mb-8 text-center">Checkout</h2>
      <div className="card space-y-4 hover:!translate-y-0">
        {trainer && (
          <div className="flex items-center gap-3 pb-4 border-b border-sage-100">
            <TrainerAvatar trainer={trainer} size="w-11 h-11" text="text-base" />
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wide text-teal-900/45">Your trainer</p>
              <p className="font-medium text-teal-900 truncate">{trainer.fullName}</p>
            </div>
          </div>
        )}
        {modality && (
          <div className="flex justify-between">
            <span className="text-teal-900/70">Modality</span>
            <span className="font-medium text-teal-900 text-right">{modality}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span className="text-teal-900/70">Plan</span>
          <span className="font-medium text-teal-900">{plan.name}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-teal-900/70">Session Days Included</span>
          <span className="font-medium text-teal-900">{plan.sessionCount}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-teal-900/70">Session Duration</span>
          <span className="font-medium text-teal-900">{plan.duration}</span>
        </div>
        <div className="flex justify-between text-lg">
          <span className="text-teal-900/70">Final Amount</span>
          <span className="font-serif text-teal-900">₹{plan.price}</span>
        </div>

        {error && <p role="alert" className="text-red-600 text-sm">{error}</p>}

        {!payment && (
          <button onClick={startPayment} disabled={starting} className="btn-primary w-full disabled:opacity-60">
            {starting ? "Please wait..." : `Proceed to Pay ₹${plan.price}`}
          </button>
        )}

        {payment && gateway && (
          <div className="pt-4 border-t border-sage-100 space-y-3">
            <button onClick={confirmPayment} disabled={status === "processing"} className="btn-primary w-full disabled:opacity-60">
              {status === "processing" ? "Processing payment..." : `Pay ₹${plan.price} securely`}
            </button>
            <button onClick={cancel} disabled={status === "processing"} className="btn-outline w-full !py-2.5 text-sm">Cancel payment</button>
          </div>
        )}

        {payment && !gateway && (
          <div className="pt-4 border-t border-sage-100 space-y-4">
            <div>
              <p className="font-serif text-xl text-teal-900">Select Payment Method</p>
              <p className="text-xs text-teal-900/50 mt-0.5">Choose one option to continue</p>
            </div>
            <div role="radiogroup" aria-label="Payment method" className="grid sm:grid-cols-2 gap-3">
              {METHODS.map((m) => {
                const active = method === m.key;
                return (
                  <button
                    type="button" key={m.key} role="radio" aria-checked={active}
                    onClick={() => setMethod(m.key)}
                    disabled={status === "processing"}
                    className={`text-left flex items-start gap-3 rounded-xl border p-4 transition-all ${
                      active ? "border-teal-800 bg-sage-50 ring-2 ring-teal-800/20 shadow-card" : "border-sage-200 bg-white hover:border-sage-400"
                    }`}
                  >
                    <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${active ? "bg-teal-800 text-cream" : "bg-sage-100 text-teal-800"}`}>
                      <Svg d={m.d} className="w-5 h-5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-medium text-teal-900 text-sm">{m.label}</span>
                      <span className="block text-xs text-teal-900/50 mt-0.5">{m.hint}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            {method && (
              <button onClick={confirmPayment} disabled={status === "processing"} className="btn-primary w-full disabled:opacity-60">
                {status === "processing" ? "Processing payment..." : `Confirm Payment ₹${plan.price}`}
              </button>
            )}
            <button onClick={cancel} disabled={status === "processing"} className="btn-outline w-full !py-2.5 text-sm">Cancel payment</button>

            <p className="text-[11px] text-center text-teal-900/45 bg-gold-300/20 rounded-lg px-3 py-2">
              Development mode: no payment gateway is configured. This is a mock payment — no real transaction takes place.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

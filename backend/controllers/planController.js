import Plan from "../models/Plan.js";
import { MODALITIES } from "../utils/modalities.js";

export const getActivePlans = async (req, res) => {
  const filter = { status: "active" };
  // Optional: only plans for a modality (plans with modality "All" or no modality fit everyone).
  if (req.query.modality && MODALITIES.includes(req.query.modality)) {
    filter.$or = [{ modality: { $in: [req.query.modality, "All"] } }, { modality: { $exists: false } }];
  }
  const plans = await Plan.find(filter).sort({ sessionCount: 1, price: 1 });
  res.json(plans);
};

// Shared validation for Admin create/update. Returns { error } or { data }.
const cleanPlan = (body, partial = false) => {
  const data = { ...body };
  delete data._id; delete data.__v; delete data.createdAt; delete data.updatedAt;
  if (!partial || data.sessionCount !== undefined) {
    const n = Number(data.sessionCount);
    if (!Number.isInteger(n) || n < 1) return { error: "Session days must be a whole number of at least 1" };
    data.sessionCount = n;
  }
  if (!partial || data.price !== undefined) {
    const n = Number(data.price);
    if (!Number.isFinite(n) || n < 0) return { error: "Price must be a valid amount" };
    data.price = n;
  }
  if (data.modality !== undefined && data.modality !== "All" && !MODALITIES.includes(data.modality)) {
    return { error: "Please select a valid modality" };
  }
  // validityDays is an OPTIONAL expiry. Empty / 0 / null => credits never expire.
  if (data.validityDays !== undefined) {
    if (data.validityDays === "" || data.validityDays === null || Number(data.validityDays) === 0) data.validityDays = null;
    else {
      const n = Number(data.validityDays);
      if (!Number.isInteger(n) || n < 1) return { error: "Validity must be a whole number of days (or left empty for no expiry)" };
      data.validityDays = n;
    }
  }
  return { data };
};

export const getAllPlans = async (req, res) => {
  const plans = await Plan.find().sort({ createdAt: -1 });
  res.json(plans);
};

export const getPlanById = async (req, res) => {
  const plan = await Plan.findById(req.params.id);
  if (!plan) return res.status(404).json({ message: "Plan not found" });
  res.json(plan);
};

export const createPlan = async (req, res) => {
  const { error, data } = cleanPlan(req.body);
  if (error) return res.status(400).json({ message: error });
  const plan = await Plan.create(data);
  res.status(201).json(plan);
};

// Editing a plan only affects FUTURE purchases; credits already granted to users are stored on the user.
export const updatePlan = async (req, res) => {
  const { error, data } = cleanPlan(req.body, true);
  if (error) return res.status(400).json({ message: error });
  const plan = await Plan.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true });
  if (!plan) return res.status(404).json({ message: "Plan not found" });
  res.json(plan);
};

export const deactivatePlan = async (req, res) => {
  const plan = await Plan.findByIdAndUpdate(
    req.params.id,
    { status: req.body.status || "inactive" },
    { new: true }
  );
  if (!plan) return res.status(404).json({ message: "Plan not found" });
  res.json(plan);
};

export const deletePlan = async (req, res) => {
  await Plan.findByIdAndDelete(req.params.id);
  res.json({ message: "Plan deleted" });
};

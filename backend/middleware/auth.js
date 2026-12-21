import jwt from "jsonwebtoken";

export const protect = (allowedRoles = []) => {
  return (req, res, next) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ message: "Not authorized, no token" });
      }
      const token = authHeader.split(" ")[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = decoded; // { id, role }

      if (allowedRoles.length && !allowedRoles.includes(decoded.role)) {
        return res.status(403).json({ message: "Forbidden: insufficient role" });
      }
      next();
    } catch (err) {
      return res.status(401).json({ message: "Not authorized, token invalid" });
    }
  };
};

// Ensures a user can only access records tied to their own ID
export const ownershipCheck = (paramKey = "userId") => (req, res, next) => {
  const targetId = req.params[paramKey] || req.body[paramKey] || req.query[paramKey];
  if (req.user.role === "admin") return next();
  if (targetId && targetId !== req.user.id) {
    return res.status(403).json({ message: "Forbidden: cannot access another user's data" });
  }
  next();
};

// Blocks unpaid / suspended user accounts from dashboard APIs. The account state is read from the database on every
// call (never from the token or the browser), so typing a dashboard URL or replaying a token cannot bypass payment.
// Non-user roles pass straight through, so it can sit on routes shared with trainers and admins.
export const requireActiveUser = async (req, res, next) => {
  try {
    if (req.user?.role !== "user") return next();
    const { default: User } = await import("../models/User.js");
    const u = await User.findById(req.user.id).select("accountStatus");
    if (!u || u.accountStatus !== "active") {
      return res.status(403).json({ code: "ACCOUNT_NOT_ACTIVE", message: "Please complete your payment to activate your account." });
    }
    next();
  } catch (err) {
    res.status(500).json({ message: "Could not verify account status" });
  }
};

import Notification from "../models/Notification.js";

export const getMyNotifications = async (req, res) => {
  const notifications = await Notification.find({ recipientId: req.user.id }).sort({ createdAt: -1 });
  res.json(notifications);
};

export const markAsRead = async (req, res) => {
  const notif = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipientId: req.user.id },
    { read: true },
    { new: true }
  );
  if (!notif) return res.status(404).json({ message: "Notification not found" });
  res.json(notif);
};

export const getAdminNotifications = async (req, res) => {
  const notifications = await Notification.find({ recipientRole: "admin" }).sort({ createdAt: -1 });
  res.json(notifications);
};

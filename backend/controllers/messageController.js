import Message from "../models/Message.js";
import Session from "../models/Session.js";
import User from "../models/User.js";
import Trainer from "../models/Trainer.js";
import Notification from "../models/Notification.js";

const verifyRelationship = async (trainerId, userId) => {
  const exists = await Session.exists({ trainerId, userId });
  return !!exists;
};

// TRAINER: list conversations (one per assigned client) with last message + unread count
export const getTrainerConversations = async (req, res) => {
  const trainerId = req.user.id;
  const sessions = await Session.find({ trainerId }).populate("userId", "fullName email");
  const usersMap = {};
  sessions.forEach((s) => {
    if (s.userId) usersMap[s.userId._id] = s.userId;
  });
  const clients = Object.values(usersMap);

  const conversations = await Promise.all(
    clients.map(async (u) => {
      const last = await Message.findOne({ trainerId, userId: u._id }).sort({ createdAt: -1 });
      const unread = await Message.countDocuments({ trainerId, userId: u._id, senderRole: "user", read: false });
      return {
        user: u,
        lastMessage: last?.text || "",
        lastMessageAt: last?.createdAt || null,
        unread,
      };
    })
  );
  conversations.sort((a, b) => new Date(b.lastMessageAt || 0) - new Date(a.lastMessageAt || 0));
  res.json(conversations);
};

// USER: get assigned trainer (first from sessions)
export const getMyTrainer = async (req, res) => {
  const session = await Session.findOne({ userId: req.user.id, trainerId: { $ne: null } })
    .populate("trainerId", "fullName profilePhoto specialization")
    .sort({ createdAt: -1 });
  res.json(session?.trainerId || null);
};

// Get conversation between logged-in user/trainer and otherId
export const getConversation = async (req, res) => {
  const { otherId } = req.params;
  let trainerId, userId;
  if (req.user.role === "trainer") {
    trainerId = req.user.id;
    userId = otherId;
  } else {
    trainerId = otherId;
    userId = req.user.id;
  }
  const authorized = await verifyRelationship(trainerId, userId);
  if (!authorized) return res.status(403).json({ message: "No conversation access" });

  const messages = await Message.find({ trainerId, userId }).sort({ createdAt: 1 });
  await Message.updateMany(
    { trainerId, userId, senderRole: req.user.role === "trainer" ? "user" : "trainer" },
    { read: true }
  );
  res.json(messages);
};

export const sendMessage = async (req, res) => {
  const { otherId } = req.params;
  const { text } = req.body;
  if (!text?.trim()) return res.status(400).json({ message: "Message text required" });

  let trainerId, userId;
  if (req.user.role === "trainer") {
    trainerId = req.user.id;
    userId = otherId;
  } else {
    trainerId = otherId;
    userId = req.user.id;
  }
  const authorized = await verifyRelationship(trainerId, userId);
  if (!authorized) return res.status(403).json({ message: "No conversation access" });

  const message = await Message.create({ trainerId, userId, senderRole: req.user.role, text: text.trim() });

  await Notification.create({
    recipientId: req.user.role === "trainer" ? userId : trainerId,
    recipientRole: req.user.role === "trainer" ? "user" : "trainer",
    title: "New Message",
    message: text.trim().slice(0, 80),
    type: "message",
  });

  res.status(201).json(message);
};

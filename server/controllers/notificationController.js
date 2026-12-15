import { Notification } from "../models/Notification.js";
import { paginate } from "../utils/paginate.js";

export const listNotifications = async (req, res, next) => {
  try {
    const result = await paginate(
      Notification,
      { userId: req.user._id },
      { page: req.query.page, limit: req.query.limit, sort: "-createdAt" }
    );
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

export const unreadCount = async (req, res, next) => {
  try {
    const count = await Notification.countDocuments({ userId: req.user._id, isRead: false });
    res.json({ success: true, count });
  } catch (err) {
    next(err);
  }
};

export const markRead = async (req, res, next) => {
  try {
    const n = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { isRead: true },
      { new: true }
    );
    if (!n) {
      return res.status(404).json({ success: false, message: "Notification not found" });
    }
    res.json({ success: true, notification: n });
  } catch (err) {
    next(err);
  }
};

export const markAllRead = async (req, res, next) => {
  try {
    await Notification.updateMany({ userId: req.user._id, isRead: false }, { isRead: true });
    res.json({ success: true, message: "All marked read" });
  } catch (err) {
    next(err);
  }
};

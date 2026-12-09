import Notification from "../models/Notification.js";

export const getNotifications = async (req, res) => {
  const { filter = "recent" } = req.query;
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  
  let query = { userId: req.user._id };
  
  if (filter === "recent") {
    query.createdAt = { $gte: sevenDaysAgo };
  } else if (filter === "unread") {
    query.isRead = false;
  } else if (filter === "read") {
    query.isRead = true;
  }
  // "all" shows everything
  
  const notifications = await Notification.find(query)
    .sort({ createdAt: -1 })
    .limit(50);
  res.json({ notifications });
};

export const markAsRead = async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    { isRead: true },
    { new: true }
  );
  if (!notification) {
    res.status(404);
    throw new Error("Notification not found");
  }
  res.json({ notification });
};

export const deleteNotification = async (req, res) => {
  const notification = await Notification.findOneAndDelete({
    _id: req.params.id,
    userId: req.user._id,
  });
  if (!notification) {
    res.status(404);
    throw new Error("Notification not found");
  }
  res.json({ message: "Notification deleted" });
};

export const createNotification = async (data) => {
  try {
    return await Notification.create(data);
  } catch (error) {
    console.error("Failed to create notification:", error);
  }
};

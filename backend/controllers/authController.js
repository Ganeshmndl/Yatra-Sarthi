import mongoose from "mongoose";
import Event from "../models/Event.js";
import FoundReport from "../models/FoundReport.js";
import MissingReport from "../models/MissingReport.js";
import SOSRequest from "../models/SOSRequest.js";
import User from "../models/User.js";
import generateToken from "../utils/generateToken.js";
import {
  deleteCloudinaryPhoto,
  uploadedPhoto,
} from "../utils/recordHelpers.js";

const EVENT_SWITCH_COOLDOWN_MS = 6 * 60 * 60 * 1000;
const EVENT_SWITCH_CORRECTION_WINDOW_MS = 5 * 60 * 1000;

const serializeUser = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  role: user.role,
  userCode: user.userCode,
  profileImage: user.profileImage || null,
  eventId: user.eventId ? user.eventId.toString() : null,
  eventSelectedAt: user.eventSelectedAt || null,
  nextEventSwitchAt: user.nextEventSwitchAt || null,
  eventSwitchCorrectionUsed: user.eventSwitchCorrectionUsed || false,
  isActive: user.isActive,
  createdAt: user.createdAt,
});

const registerUser = async (req, res) => {
  const { name, email, password } = req.body;

  const existingUser = await User.findOne({ email });

  if (existingUser) {
    res.status(409);
    throw new Error("An account with this email already exists");
  }

  let user;

  try {
    user = await User.create({ name, email, password });
  } catch (error) {
    if (error?.code === 11000) {
      res.status(409);
      throw new Error("An account with this email already exists");
    }
    throw error;
  }

  res.status(201).json({
    token: generateToken(user),
    user: serializeUser(user),
  });
};

const loginUser = async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select("+password");

  if (!user || !(await user.comparePassword(password))) {
    res.status(401);
    throw new Error("Invalid email or password");
  }

  if (!user.isActive) {
    res.status(403);
    throw new Error("This account has been disabled");
  }

  res.status(200).json({
    token: generateToken(user),
    user: serializeUser(user),
  });
};

const getCurrentUser = async (req, res) => {
  res.status(200).json({ user: serializeUser(req.user) });
};

const updateProfile = async (req, res) => {
  const invalidFields = Object.keys(req.body).filter(
    (field) => field !== "name",
  );
  const hasName = req.body.name !== undefined;
  const updatedName =
    typeof req.body.name === "string" ? req.body.name.trim() : null;
  if (
    invalidFields.length > 0 ||
    (!hasName && !req.file) ||
    (hasName &&
      (!updatedName || updatedName.length > 80))
  ) {
    await deleteCloudinaryPhoto(uploadedPhoto(req.file));
    res.status(400);
    throw new Error("Only a valid name and profile image can be updated");
  }

  const previousImage =
    req.user.profileImage?.toObject?.() || req.user.profileImage;
  const nextImage = uploadedPhoto(req.file);
  if (hasName) req.user.name = updatedName;
  if (nextImage) req.user.profileImage = nextImage;

  try {
    await req.user.save();
  } catch (error) {
    await deleteCloudinaryPhoto(nextImage);
    throw error;
  }

  if (nextImage && previousImage?.publicId !== nextImage.publicId) {
    await deleteCloudinaryPhoto(previousImage);
  }

  res.status(200).json({ user: serializeUser(req.user) });
};

const selectEvent = async (req, res) => {
  const { eventId } = req.body;

  if (!mongoose.isValidObjectId(eventId)) {
    res.status(400);
    throw new Error("A valid eventId is required");
  }

  const event = await Event.findById(eventId);

  if (!event) {
    res.status(404);
    throw new Error("Event not found");
  }

  if (["completed", "cancelled"].includes(event.status)) {
    res.status(400);
    throw new Error("This event is not available for selection");
  }

  const isUser = req.user.role === "user";
  const isSameEvent = req.user.eventId?.toString() === event._id.toString();
  if (isUser && isSameEvent) {
    res.status(200).json({
      event,
      user: serializeUser(req.user),
    });
    return;
  }

  const now = new Date();
  let correctionUsed = false;
  if (isUser && req.user.eventId) {
    const nextSwitchAt = req.user.nextEventSwitchAt
      ? new Date(req.user.nextEventSwitchAt)
      : null;

    if (nextSwitchAt && now < nextSwitchAt) {
      const selectedAt = req.user.eventSelectedAt
        ? new Date(req.user.eventSelectedAt)
        : null;
      const correctionWindowOpen =
        selectedAt &&
        now >= selectedAt &&
        now - selectedAt <= EVENT_SWITCH_CORRECTION_WINDOW_MS &&
        !req.user.eventSwitchCorrectionUsed;

      if (correctionWindowOpen) {
        const activityQuery = {
          userId: req.user._id,
          eventId: req.user.eventId,
          createdAt: { $gt: selectedAt },
        };
        const [missingReport, foundReport, sosRequest] = await Promise.all([
          MissingReport.exists(activityQuery),
          FoundReport.exists(activityQuery),
          SOSRequest.exists(activityQuery),
        ]);
        correctionUsed = Boolean(missingReport || foundReport || sosRequest);
      } else {
        correctionUsed = true;
      }

      if (correctionUsed) {
        const remainingSeconds = Math.max(
          0,
          Math.ceil((nextSwitchAt.getTime() - now.getTime()) / 1000),
        );
        return res.status(403).json({
          message: "You cannot switch events yet.",
          nextEventSwitchAt: nextSwitchAt,
          remainingSeconds,
        });
      }

      correctionUsed = true;
    }
  }

  req.user.eventId = event._id;
  if (isUser) {
    req.user.eventSelectedAt = now;
    req.user.nextEventSwitchAt = new Date(
      now.getTime() + EVENT_SWITCH_COOLDOWN_MS,
    );
    req.user.eventSwitchCorrectionUsed = correctionUsed;
  }
  await req.user.save();

  res.status(200).json({
    event,
    user: serializeUser(req.user),
  });
};

export {
  getCurrentUser,
  loginUser,
  registerUser,
  selectEvent,
  updateProfile,
};

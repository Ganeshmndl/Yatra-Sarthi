import mongoose from "mongoose";
import Event from "../models/Event.js";
import User from "../models/User.js";
import generateToken from "../utils/generateToken.js";
import {
  EVENT_SWITCH_COOLDOWN_MS,
  evaluateSlotReplacement,
  getSelectionState,
  idString,
  migrateLegacySelection,
  syncActiveEvent,
} from "../utils/eventSlotSelection.js";
import {
  deleteCloudinaryPhoto,
  uploadedPhoto,
} from "../utils/recordHelpers.js";

const serializeUser = (user) => {
  const state = getSelectionState(user);
  const activeSelectedAt =
    state.activePrefix === "private"
      ? state.privateSelectedAt
      : state.publicSelectedAt;
  const activeNextSwitchAt =
    state.activePrefix === "private"
      ? state.privateNextSwitchAt
      : state.publicNextSwitchAt;
  const activeCorrectionUsed =
    state.activePrefix === "private"
      ? state.privateCorrectionUsed
      : state.publicCorrectionUsed;

  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    userCode: user.userCode,
    profileImage: user.profileImage || null,
    eventId: idString(state.activeEventId),
    publicEventId: idString(state.publicEventId),
    privateEventId: idString(state.privateEventId),
    activeEventId: idString(state.activeEventId),
    publicSelectedAt: state.publicSelectedAt,
    publicNextSwitchAt: state.publicNextSwitchAt,
    publicCorrectionUsed: state.publicCorrectionUsed,
    privateSelectedAt: state.privateSelectedAt,
    privateNextSwitchAt: state.privateNextSwitchAt,
    privateCorrectionUsed: state.privateCorrectionUsed,
    eventSelectedAt: activeSelectedAt,
    nextEventSwitchAt: activeNextSwitchAt,
    eventSwitchCorrectionUsed: activeCorrectionUsed,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
};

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
  const state = getSelectionState(req.user);
  migrateLegacySelection(req.user, state);

  const eventKey = event._id.toString();
  const targetPrefix = event.visibility === "private" ? "private" : "public";
  const slotField = `${targetPrefix}EventId`;
  const selectedAtField = `${targetPrefix}SelectedAt`;
  const nextSwitchAtField = `${targetPrefix}NextSwitchAt`;
  const correctionUsedField = `${targetPrefix}CorrectionUsed`;
  const currentSlotEventId = req.user[slotField];

  if (
    targetPrefix === "private" &&
    idString(currentSlotEventId) !== eventKey
  ) {
    res.status(403);
    throw new Error(
      "Private event registration is required before selecting this event",
    );
  }

  if (idString(currentSlotEventId) === eventKey) {
    syncActiveEvent(req.user, currentSlotEventId, targetPrefix);
    await req.user.save();
    res.status(200).json({
      event,
      user: serializeUser(req.user),
    });
    return;
  }

  const now = new Date();
  const switchDecision = await evaluateSlotReplacement(
    req.user,
    targetPrefix,
    event._id,
    now,
  );
  if (!switchDecision.allowed) {
    return res.status(403).json({
      message: "You cannot switch events yet.",
      nextEventSwitchAt: switchDecision.nextSwitchAt,
      slot: targetPrefix,
      remainingSeconds: switchDecision.remainingSeconds,
    });
  }

  req.user[slotField] = event._id;
  if (isUser) {
    req.user[selectedAtField] = now;
    req.user[nextSwitchAtField] = new Date(
      now.getTime() + EVENT_SWITCH_COOLDOWN_MS,
    );
    req.user[correctionUsedField] = switchDecision.correctionUsed;
  }
  syncActiveEvent(req.user, event._id, targetPrefix);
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

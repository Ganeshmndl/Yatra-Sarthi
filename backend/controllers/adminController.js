import mongoose from "mongoose";
import Event from "../models/Event.js";
import FoundReport from "../models/FoundReport.js";
import Match from "../models/Match.js";
import MissingReport from "../models/MissingReport.js";
import SOSRequest from "../models/SOSRequest.js";
import User from "../models/User.js";
import clearEventSelection from "../utils/clearEventSelection.js";
import { deleteCloudinaryPhoto, uploadedPhoto } from "../utils/recordHelpers.js";

const roles = ["user", "committee", "admin", "checkin_staff"];
const eventStatuses = ["upcoming", "active", "completed"];
const eventVisibilities = ["public", "private"];

const parseBoundaryPoints = (value, res) => {
  let points = value;
  if (typeof points === "string") {
    try {
      points = JSON.parse(points);
    } catch {
      res.status(400);
      throw new Error("boundaryPoints must be a valid JSON array");
    }
  }

  if (!Array.isArray(points)) {
    res.status(400);
    throw new Error("boundaryPoints must be an array");
  }
  if (points.length === 0) return [];
  if (points.length < 3 || points.length > 100) {
    res.status(400);
    throw new Error("boundaryPoints must contain between 3 and 100 points");
  }

  return points.map((point) => {
    const latitudeValue = point?.latitude;
    const longitudeValue = point?.longitude;
    const isNumericValue = (coordinate) =>
      typeof coordinate === "number" ||
      (typeof coordinate === "string" && coordinate.trim() !== "");
    const latitude = Number(latitudeValue);
    const longitude = Number(longitudeValue);

    if (
      !point ||
      typeof point !== "object" ||
      Array.isArray(point) ||
      !isNumericValue(latitudeValue) ||
      !isNumericValue(longitudeValue) ||
      !Number.isFinite(latitude) ||
      latitude < -90 ||
      latitude > 90 ||
      !Number.isFinite(longitude) ||
      longitude < -180 ||
      longitude > 180
    ) {
      res.status(400);
      throw new Error("boundaryPoints must contain valid latitude/longitude coordinates");
    }

    return { latitude, longitude };
  });
};

const serializeEventPayload = (body, res) => {
  const payload = {};
  for (const field of ["name", "province", "district", "venue", "description"]) {
    if (body[field] !== undefined) payload[field] = String(body[field]).trim();
  }
  if (body.startDate !== undefined) payload.startDate = new Date(body.startDate);
  if (body.endDate !== undefined) payload.endDate = new Date(body.endDate);
  if (body.capacity !== undefined) payload.capacity = Number(body.capacity);
  if (body.status !== undefined) payload.status = body.status;
  if (body.visibility !== undefined) payload.visibility = body.visibility;
  if (body.committeeIds !== undefined) {
    const raw = Array.isArray(body.committeeIds)
      ? body.committeeIds
      : String(body.committeeIds || "")
          .split(",")
          .filter(Boolean);
    payload.committeeIds = [...new Set(raw.map(String))];
  }
  if (body.boundaryPoints !== undefined) {
    payload.boundaryPoints = parseBoundaryPoints(body.boundaryPoints, res);
  }
  return payload;
};

const validateEventPayload = (payload, isCreate, res) => {
  for (const field of ["name", "province", "district", "venue"]) {
    if ((isCreate || payload[field] !== undefined) && !payload[field]) {
      res.status(400);
      throw new Error(`${field} is required`);
    }
  }

  if ((isCreate || payload.startDate !== undefined) && Number.isNaN(payload.startDate?.getTime())) {
    res.status(400);
    throw new Error("Valid start date is required");
  }

  if (payload.endDate !== undefined && Number.isNaN(payload.endDate?.getTime())) {
    res.status(400);
    throw new Error("Valid end date is required");
  }

  if (payload.startDate && payload.endDate && payload.endDate < payload.startDate) {
    res.status(400);
    throw new Error("End date cannot be before start date");
  }

  if ((isCreate || payload.capacity !== undefined) && (!Number.isInteger(payload.capacity) || payload.capacity < 1)) {
    res.status(400);
    throw new Error("Capacity must be a positive integer");
  }

  if (payload.status !== undefined && !eventStatuses.includes(payload.status)) {
    res.status(400);
    throw new Error(`Status must be one of: ${eventStatuses.join(", ")}`);
  }

  if (
    payload.visibility !== undefined &&
    !eventVisibilities.includes(payload.visibility)
  ) {
    res.status(400);
    throw new Error(`Visibility must be one of: ${eventVisibilities.join(", ")}`);
  }

  if (payload.committeeIds?.some((id) => !mongoose.isValidObjectId(id))) {
    res.status(400);
    throw new Error("committeeIds must contain valid user IDs");
  }
};

const getDashboard = async (_req, res) => {
  const [
    totalUsers,
    totalCommittees,
    activeEvents,
    missingReports,
    foundReports,
    sosRequests,
    events,
    missingByEvent,
    foundByEvent,
    sosByEvent,
    resolvedReports,
    totalReports,
  ] = await Promise.all([
    User.countDocuments({ role: "user" }),
    User.countDocuments({ role: "committee" }),
    Event.countDocuments({ status: "active" }),
    MissingReport.countDocuments(),
    FoundReport.countDocuments(),
    SOSRequest.countDocuments(),
    Event.find().select("name status startDate").sort({ startDate: 1 }),
    MissingReport.aggregate([{ $group: { _id: "$eventId", count: { $sum: 1 } } }]),
    FoundReport.aggregate([{ $group: { _id: "$eventId", count: { $sum: 1 } } }]),
    SOSRequest.aggregate([{ $group: { _id: "$eventId", count: { $sum: 1 } } }]),
    Promise.all([
      MissingReport.countDocuments({ reviewStatus: "resolved" }),
      FoundReport.countDocuments({ reviewStatus: "resolved" }),
      SOSRequest.countDocuments({ status: "resolved" }),
    ]),
    Promise.all([
      MissingReport.countDocuments(),
      FoundReport.countDocuments(),
      SOSRequest.countDocuments(),
    ]),
  ]);

  const toMap = (rows) =>
    rows.reduce((result, row) => {
      result[row._id?.toString()] = row.count;
      return result;
    }, {});
  const missingMap = toMap(missingByEvent);
  const foundMap = toMap(foundByEvent);
  const sosMap = toMap(sosByEvent);
  const chartByEvent = events.map((event) => ({
    eventId: event._id,
    name: event.name,
    missing: missingMap[event._id.toString()] || 0,
    found: foundMap[event._id.toString()] || 0,
    sos: sosMap[event._id.toString()] || 0,
    active: event.status === "active" ? 1 : 0,
  }));
  const resolvedTotal = resolvedReports.reduce((sum, value) => sum + value, 0);
  const reportTotal = totalReports.reduce((sum, value) => sum + value, 0);

  res.json({
    kpis: {
      totalUsers,
      totalCommittees,
      activeEvents,
      missingReports,
      foundReports,
      sosRequests,
    },
    trends: {
      totalUsers: "+8%",
      totalCommittees: "+3%",
      activeEvents: "+2",
      missingReports: "-4%",
      foundReports: "+6%",
      sosRequests: "-1%",
    },
    analytics: {
      byEvent: chartByEvent,
      resolutionRate: reportTotal ? Math.round((resolvedTotal / reportTotal) * 100) : 0,
      activeEvents,
    },
  });
};

const getUsers = async (req, res) => {
  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  if (req.query.search?.trim()) {
    const pattern = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ name: pattern }, { email: pattern }];
  }
  const users = await User.find(filter)
    .select("-password")
    .populate("eventId", "name")
    .sort({ createdAt: -1 });
  res.json({ users });
};

const updateUser = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400);
    throw new Error("Invalid user ID");
  }
  const updates = {};
  if (req.body.role !== undefined) {
    if (!roles.includes(req.body.role)) {
      res.status(400);
      throw new Error("Invalid role");
    }
    updates.role = req.body.role;
  }
  if (req.body.isActive !== undefined) updates.isActive = Boolean(req.body.isActive);
  if (req.body.eventId !== undefined) {
    updates.eventId = req.body.eventId || null;
    if (updates.eventId && !mongoose.isValidObjectId(updates.eventId)) {
      res.status(400);
      throw new Error("Invalid event ID");
    }
    updates.activeEventId = updates.eventId;
    updates.publicEventId = updates.eventId;
  }
  const user = await User.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  })
    .select("-password")
    .populate("eventId", "name");
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }
  if (
    req.body.role !== undefined &&
    req.body.role !== "checkin_staff"
  ) {
    await Event.updateMany(
      { checkInStaffIds: user._id },
      { $pull: { checkInStaffIds: user._id } },
    );
  }
  res.json({ user });
};

const resetUserEventLock = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400);
    throw new Error("Invalid user ID");
  }

  const requestedSlot = req.body.slot;
  if (
    requestedSlot !== undefined &&
    !["public", "private"].includes(requestedSlot)
  ) {
    res.status(400);
    throw new Error("slot must be either public or private");
  }

  const currentUser = await User.findById(req.params.id);
  if (!currentUser) {
    res.status(404);
    throw new Error("User not found");
  }

  const publicEventId =
    currentUser.publicEventId ||
    (!currentUser.privateEventId ? currentUser.eventId : null);
  const privateEventId = currentUser.privateEventId;
  const activeEventId =
    currentUser.activeEventId || currentUser.eventId || publicEventId;
  const activeSlot =
    activeEventId &&
    privateEventId &&
    activeEventId.toString() === privateEventId.toString()
      ? "private"
      : "public";
  const slot = requestedSlot || activeSlot;
  const slotPrefix = slot === "private" ? "private" : "public";
  const updates = {
    [`${slotPrefix}SelectedAt`]: null,
    [`${slotPrefix}NextSwitchAt`]: null,
    [`${slotPrefix}CorrectionUsed`]: false,
  };

  if (requestedSlot !== undefined) {
    updates[`${slotPrefix}EventId`] = null;
    const clearedEventId =
      slot === "private" ? privateEventId : publicEventId;
    if (
      clearedEventId &&
      activeEventId &&
      clearedEventId.toString() === activeEventId.toString()
    ) {
      const nextEventId = slot === "private" ? publicEventId : privateEventId;
      const nextPrefix = slot === "private" ? "public" : "private";
      updates.activeEventId = nextEventId || null;
      updates.eventId = nextEventId || null;
      updates.eventSelectedAt = nextEventId
        ? currentUser[`${nextPrefix}SelectedAt`] || null
        : null;
      updates.nextEventSwitchAt = nextEventId
        ? currentUser[`${nextPrefix}NextSwitchAt`] || null
        : null;
      updates.eventSwitchCorrectionUsed = nextEventId
        ? currentUser[`${nextPrefix}CorrectionUsed`] || false
        : false;
    }
  } else {
    updates.eventSelectedAt = null;
    updates.nextEventSwitchAt = null;
    updates.eventSwitchCorrectionUsed = false;
  }

  const user = await User.findByIdAndUpdate(
    req.params.id,
    { $set: updates },
    { new: true, runValidators: true },
  )
    .select("-password")
    .populate("eventId", "name");

  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }

  res.json({ user });
};

const deleteUser = async (req, res) => {
  if (req.params.id === req.user._id.toString()) {
    res.status(400);
    throw new Error("You cannot delete your own admin account");
  }
  const user = await User.findByIdAndDelete(req.params.id);
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }
  await Event.updateMany(
    {
      $or: [
        { committeeIds: user._id },
        { checkInStaffIds: user._id },
      ],
    },
    {
      $pull: {
        committeeIds: user._id,
        checkInStaffIds: user._id,
      },
    },
  );
  res.json({ message: "User deleted" });
};

const getCommittees = async (_req, res) => {
  const committees = await User.find({ role: "committee" }).select("-password").sort({ name: 1 });
  const events = await Event.find({ committeeIds: { $in: committees.map((committee) => committee._id) } }).select("name committeeIds");
  const assignedByCommittee = events.reduce((result, event) => {
    for (const committeeId of event.committeeIds) {
      const key = committeeId.toString();
      result[key] ||= [];
      result[key].push({ _id: event._id, name: event.name });
    }
    return result;
  }, {});
  res.json({
    committees: committees.map((committee) => ({
      ...committee.toObject(),
      assignedEvents: assignedByCommittee[committee._id.toString()] || [],
    })),
  });
};

const getEvents = async (_req, res) => {
  const events = await Event.find()
    .populate("committeeIds", "name email")
    .sort({ startDate: 1, createdAt: -1 });
  res.json({ events });
};

const createEvent = async (req, res) => {
  const payload = serializeEventPayload(req.body, res);
  validateEventPayload(payload, true, res);
  const photo = uploadedPhoto(req.file);
  if (photo) payload.banner = photo;
  try {
    const event = await Event.create(payload);
    await event.populate("committeeIds", "name email");
    res.status(201).json({ event });
  } catch (error) {
    await deleteCloudinaryPhoto(photo);
    throw error;
  }
};

const updateEvent = async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) {
    res.status(404);
    throw new Error("Event not found");
  }
  const payload = serializeEventPayload(req.body, res);
  validateEventPayload(payload, false, res);
  const oldBanner = event.banner?.toObject?.() || event.banner;
  Object.assign(event, payload);
  if (req.file) event.banner = uploadedPhoto(req.file);
  try {
    await event.save();
    if (req.file) await deleteCloudinaryPhoto(oldBanner);
    await event.populate("committeeIds", "name email");
    res.json({ event });
  } catch (error) {
    if (req.file) await deleteCloudinaryPhoto(event.banner);
    throw error;
  }
};

const deleteEvent = async (req, res) => {
  const event = await Event.findByIdAndDelete(req.params.id);
  if (!event) {
    res.status(404);
    throw new Error("Event not found");
  }
  await Promise.all([
    clearEventSelection(event._id),
    Match.deleteMany({ eventId: event._id }),
    deleteCloudinaryPhoto(event.banner),
  ]);
  res.json({ message: "Event deleted" });
};

const assignCommittee = async (req, res) => {
  const { committeeId, action = "assign" } = req.body;
  if (!mongoose.isValidObjectId(committeeId)) {
    res.status(400);
    throw new Error("Valid committeeId is required");
  }
  const committee = await User.findOne({ _id: committeeId, role: "committee" });
  if (!committee) {
    res.status(404);
    throw new Error("Committee member not found");
  }
  const update =
    action === "remove"
      ? { $pull: { committeeIds: committee._id } }
      : { $addToSet: { committeeIds: committee._id } };
  const event = await Event.findByIdAndUpdate(req.params.id, update, { new: true })
    .populate("committeeIds", "name email");
  if (!event) {
    res.status(404);
    throw new Error("Event not found");
  }
  res.json({ event });
};

const assignCheckInStaff = async (req, res) => {
  const { staffId, action = "assign" } = req.body;
  if (!mongoose.isValidObjectId(staffId)) {
    res.status(400);
    throw new Error("Valid staffId is required");
  }
  if (!["assign", "remove"].includes(action)) {
    res.status(400);
    throw new Error("action must be either assign or remove");
  }

  const staffMember = await User.findOne({
    _id: staffId,
    role: "checkin_staff",
  });
  if (!staffMember) {
    res.status(404);
    throw new Error("Check-In Staff user not found");
  }

  const update =
    action === "remove"
      ? { $pull: { checkInStaffIds: staffMember._id } }
      : { $addToSet: { checkInStaffIds: staffMember._id } };
  const event = await Event.findByIdAndUpdate(req.params.id, update, {
    new: true,
  }).populate("checkInStaffIds", "name email userCode");
  if (!event) {
    res.status(404);
    throw new Error("Event not found");
  }
  res.json({ event });
};

export {
  assignCheckInStaff,
  assignCommittee,
  createEvent,
  deleteEvent,
  deleteUser,
  getCommittees,
  getDashboard,
  getEvents,
  getUsers,
  resetUserEventLock,
  updateEvent,
  updateUser,
};

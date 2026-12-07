import { createHash, randomBytes } from "node:crypto";
import mongoose from "mongoose";
import Event from "../models/Event.js";
import EventRegistration from "../models/EventRegistration.js";
import GuestInvite from "../models/GuestInvite.js";
import {
  EVENT_SWITCH_COOLDOWN_MS,
  evaluateSlotReplacement,
  getSelectionState,
  migrateLegacySelection,
  syncActiveEvent,
} from "../utils/eventSlotSelection.js";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const normalizePhone = (value) => value.replace(/\D/g, "");
const phoneDigitsPattern = (digits) =>
  digits.split("").map(escapeRegex).join("\\D*");
const registrationSummary = (registration) => ({
  id: registration._id.toString(),
  status: registration.status,
  registeredAt: registration.registeredAt,
  checkedInAt: registration.checkedInAt || null,
});
const eventSummary = (event) => ({
  id: event._id.toString(),
  name: event.name,
  venue: event.venue,
  province: event.province,
  district: event.district,
  startDate: event.startDate,
  endDate: event.endDate,
});

const getPrivateEvent = async (eventId, res) => {
  if (!mongoose.isValidObjectId(eventId)) {
    res.status(400);
    throw new Error("Invalid event ID");
  }
  const event = await Event.findById(eventId);
  if (!event) {
    res.status(404);
    throw new Error("Event not found");
  }
  if (event.visibility !== "private") {
    res.status(400);
    throw new Error("This is a public event; use normal event selection");
  }
  if (["completed", "cancelled"].includes(event.status)) {
    res.status(400);
    throw new Error("This event is not available for registration");
  }
  return event;
};

const findInvite = async (eventId, identifier, res) => {
  const normalizedIdentifier = identifier.trim();
  if (emailPattern.test(normalizedIdentifier)) {
    const invite = await GuestInvite.findOne({
      eventId,
      emailNormalized: normalizedIdentifier.toLowerCase(),
    });
    if (!invite) {
      res.status(403);
      throw new Error("No guest invitation matches this identifier");
    }
    return invite;
  }

  const digits = normalizePhone(normalizedIdentifier);
  if (!digits) {
    res.status(403);
    throw new Error("No guest invitation matches this identifier");
  }

  const phonePattern =
    digits.length >= 10
      ? new RegExp(`${phoneDigitsPattern(digits.slice(-10))}\\D*$`)
      : new RegExp(`^\\D*${phoneDigitsPattern(digits)}\\D*$`);
  const phoneInvites = await GuestInvite.find({
    eventId,
    phoneNormalized: phonePattern,
  });
  const matchingInvites = phoneInvites.filter((invite) => {
    const invitedDigits = normalizePhone(
      invite.phoneNormalized || invite.phone || "",
    );
    if (digits.length < 10 || invitedDigits.length < 10) {
      return digits === invitedDigits;
    }
    return digits.slice(-10) === invitedDigits.slice(-10);
  });

  if (matchingInvites.length > 1) {
    res.status(409);
    throw new Error("Multiple invitations match this phone number; use email");
  }
  if (matchingInvites.length === 0) {
    res.status(403);
    throw new Error("No guest invitation matches this identifier");
  }
  return matchingInvites[0];
};

const requireAvailableInvite = (invite, user, res) => {
  if (
    invite.status === "registered" &&
    invite.registeredUserId?.toString() !== user._id.toString()
  ) {
    res.status(409);
    throw new Error("This guest invitation has already been used");
  }
};

const claimInvite = async (invite, userId, registrationId, res) => {
  if (!invite) return false;

  if (invite.status === "invited") {
    const claimedInvite = await GuestInvite.findOneAndUpdate(
      { _id: invite._id, status: "invited" },
      {
        $set: {
          status: "registered",
          registeredUserId: userId,
          registrationId,
        },
      },
      { new: true, runValidators: true },
    );
    if (claimedInvite) return true;
  } else if (invite.status === "registered") {
    const updatedInvite = await GuestInvite.findOneAndUpdate(
      {
        _id: invite._id,
        status: "registered",
        registeredUserId: userId,
      },
      { $set: { registrationId } },
      { new: true, runValidators: true },
    );
    if (updatedInvite) return false;
  }

  const latestInvite = await GuestInvite.findById(invite._id);
  if (latestInvite?.registeredUserId?.toString() === userId.toString()) {
    return false;
  }
  res.status(409);
  throw new Error("This guest invitation has already been used");
};

const rollbackInviteClaim = async (invite, userId, registrationId) => {
  if (!invite) return;
  await GuestInvite.findOneAndUpdate(
    {
      _id: invite._id,
      status: "registered",
      registeredUserId: userId,
      registrationId,
    },
    {
      $set: { status: "invited", registeredUserId: null, registrationId: null },
    },
  );
};

const createQrToken = () => {
  const token = randomBytes(32).toString("base64url");
  return {
    token,
    hash: createHash("sha256").update(token).digest("hex"),
  };
};

const registerForPrivateEvent = async (req, res) => {
  if (req.user.role !== "user") {
    res.status(403);
    throw new Error("Only normal users can register for private events");
  }

  const event = await getPrivateEvent(req.params.eventId, res);
  const guestCount = await GuestInvite.countDocuments({ eventId: event._id });
  const identifier =
    typeof req.body?.identifier === "string" ? req.body.identifier.trim() : "";
  let invite = null;
  if (guestCount > 0) {
    if (!identifier) {
      res.status(400);
      throw new Error("An invited email or phone number is required");
    }
    invite = await findInvite(event._id, identifier, res);
    requireAvailableInvite(invite, req.user, res);
  }

  const state = getSelectionState(req.user);
  migrateLegacySelection(req.user, state);
  const now = new Date();
  const switchDecision = await evaluateSlotReplacement(
    req.user,
    "private",
    event._id,
    now,
  );
  if (!switchDecision.allowed) {
    return res.status(403).json({
      message: "You cannot switch events yet.",
      nextEventSwitchAt: switchDecision.nextSwitchAt,
      slot: "private",
      remainingSeconds: switchDecision.remainingSeconds,
    });
  }

  const existingRegistration = await EventRegistration.findOne({
    eventId: event._id,
    userId: req.user._id,
  });
  if (
    existingRegistration?.inviteId &&
    invite &&
    existingRegistration.inviteId.toString() !== invite._id.toString()
  ) {
    res.status(409);
    throw new Error("This user already has a registration for another invitation");
  }

  const registrationId =
    existingRegistration?._id || new mongoose.Types.ObjectId();
  const claimedInvite = await claimInvite(
    invite,
    req.user._id,
    registrationId,
    res,
  );

  const { token, hash } = createQrToken();
  let registration;
  let createdRegistration = !existingRegistration;
  try {
    if (existingRegistration) {
      existingRegistration.qrTokenHash = hash;
      if (existingRegistration.status === "cancelled") {
        existingRegistration.status = "registered";
        existingRegistration.registeredAt = now;
        existingRegistration.checkedInAt = null;
        existingRegistration.checkedInBy = null;
      }
      if (invite && !existingRegistration.inviteId) {
        existingRegistration.inviteId = invite._id;
      }
      registration = await existingRegistration.save();
    } else {
      registration = await EventRegistration.create({
        _id: registrationId,
        eventId: event._id,
        userId: req.user._id,
        ...(invite ? { inviteId: invite._id } : {}),
        status: "registered",
        qrTokenHash: hash,
        registeredAt: now,
      });
    }
  } catch (error) {
    if (claimedInvite) {
      await rollbackInviteClaim(invite, req.user._id, registrationId);
    }
    if (error?.code === 11000) {
      res.status(409);
      throw new Error("This user or guest invitation is already registered");
    }
    throw error;
  }

  req.user.privateEventId = event._id;
  if (!switchDecision.sameEvent) {
    req.user.privateSelectedAt = now;
    req.user.privateNextSwitchAt = new Date(
      now.getTime() + EVENT_SWITCH_COOLDOWN_MS,
    );
    req.user.privateCorrectionUsed = switchDecision.correctionUsed;
  }
  syncActiveEvent(req.user, event._id, "private");
  await req.user.save();

  res.status(createdRegistration ? 201 : 200).json({
    event: eventSummary(event),
    registration: registrationSummary(registration),
    qrPayload: `YS1.${registration._id.toString()}.${token}`,
  });
};

const getMyPrivatePass = async (req, res) => {
  if (req.user.role !== "user") {
    res.status(403);
    throw new Error("Only normal users can access private event passes");
  }
  if (!mongoose.isValidObjectId(req.params.eventId)) {
    res.status(400);
    throw new Error("Invalid event ID");
  }
  const event = await Event.findById(req.params.eventId);
  if (!event) {
    res.status(404);
    throw new Error("Event not found");
  }

  const registration = await EventRegistration.findOne({
    eventId: event._id,
    userId: req.user._id,
  });
  if (!registration) {
    res.status(404);
    throw new Error("Event registration not found");
  }

  res.json({
    registration: registrationSummary(registration),
    user: {
      name: req.user.name,
      userCode: req.user.userCode,
    },
    event: eventSummary(event),
  });
};

export { getMyPrivatePass, registerForPrivateEvent };

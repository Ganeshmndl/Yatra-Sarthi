import { createHash, timingSafeEqual } from "node:crypto";
import mongoose from "mongoose";
import Event from "../models/Event.js";
import EventRegistration from "../models/EventRegistration.js";
import GuestInvite from "../models/GuestInvite.js";

const registrationStatuses = ["registered", "checked_in"];
const guestStatuses = ["invited", "registered", "checked_in"];
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const eventSummary = (event) => ({
  eventId: event._id.toString(),
  name: event.name,
  venue: event.venue,
  province: event.province,
  district: event.district,
  startDate: event.startDate,
  endDate: event.endDate,
  status: event.status,
});

const buildGuestPreview = (registration) => {
  const invite =
    registration.inviteId && registration.inviteId.name !== undefined
      ? registration.inviteId
      : null;
  const user =
    registration.userId && registration.userId.name !== undefined
      ? registration.userId
      : null;

  return {
    name: invite?.name || user?.name || "",
    email: invite?.email || user?.email || "",
    phone: invite?.phone || "",
    userCode: user?.userCode || null,
    registrationId: registration._id.toString(),
    status: registration.status,
  };
};

const eventRegistrationPopulate = (query, includeQrTokenHash = false) =>
  query
    .select(
      `${includeQrTokenHash ? "+qrTokenHash " : ""}userId inviteId status checkedInAt`,
    )
    .populate("userId", "name email userCode")
    .populate("inviteId", "name email phone");

const listAssignedEvents = async (req, res) => {
  const events = await Event.find({
    visibility: "private",
    checkInStaffIds: req.user._id,
  })
    .select("name venue province district startDate endDate status")
    .sort({ startDate: 1 });
  res.json({ events: events.map(eventSummary) });
};

const getEventStats = async (req, res) => {
  const eventId = req.checkInEvent._id;
  const [invitedTotal, invitedNotRegistered, registeredTotal, checkedInTotal] =
    await Promise.all([
      GuestInvite.countDocuments({ eventId }),
      GuestInvite.countDocuments({ eventId, status: "invited" }),
      EventRegistration.countDocuments({
        eventId,
        status: { $in: registrationStatuses },
      }),
      EventRegistration.countDocuments({ eventId, status: "checked_in" }),
    ]);

  res.json({
    invitedTotal,
    registeredTotal,
    checkedInTotal,
    remainingRegistered: registeredTotal - checkedInTotal,
    invitedNotRegistered,
  });
};

const getEventGuests = async (req, res) => {
  const eventId = req.checkInEvent._id;
  const statusFilter = req.query.status;
  if (statusFilter !== undefined && !guestStatuses.includes(statusFilter)) {
    res.status(400);
    throw new Error(`status must be one of: ${guestStatuses.join(", ")}`);
  }
  const search =
    typeof req.query.search === "string" ? req.query.search.trim() : "";
  const searchPattern = search
    ? new RegExp(escapeRegex(search), "i")
    : null;
  const phoneSearch = search.replace(/\D/g, "");

  const [invites, registrations] = await Promise.all([
    statusFilter === undefined || statusFilter === "invited"
      ? GuestInvite.find({ eventId, status: "invited" }).select(
          "name email phone",
        )
      : [],
    statusFilter === undefined ||
    statusFilter === "registered" ||
    statusFilter === "checked_in"
      ? eventRegistrationPopulate(
          EventRegistration.find({
            eventId,
            status:
              statusFilter === undefined
                ? { $in: registrationStatuses }
                : statusFilter,
          }),
        )
      : [],
  ]);

  const guestList = [
    ...invites.map((invite) => ({
      name: invite.name,
      email: invite.email,
      phone: invite.phone || "",
      status: "invited",
    })),
    ...registrations.map((registration) => buildGuestPreview(registration)),
  ];
  const filteredGuests = searchPattern
    ? guestList.filter((guest) =>
      [guest.name, guest.email, guest.phone, guest.userCode || ""].some(
        (value) => searchPattern.test(value),
      ) ||
      (phoneSearch.length > 0 &&
        guest.phone.replace(/\D/g, "").includes(phoneSearch)),
      )
    : guestList;

  res.json({ guests: filteredGuests });
};

const parseQrPayload = (qrPayload) => {
  if (typeof qrPayload !== "string") return null;
  const match = /^YS1\.([a-f\d]{24})\.([A-Za-z0-9_-]+)$/i.exec(qrPayload);
  return match ? { registrationId: match[1], token: match[2] } : null;
};

const isValidQrToken = (token, storedHash) => {
  if (typeof storedHash !== "string" || !/^[a-f\d]{64}$/i.test(storedHash)) {
    return false;
  }
  const expected = Buffer.from(storedHash, "hex");
  const actual = createHash("sha256").update(token).digest();
  return expected.length === actual.length && timingSafeEqual(expected, actual);
};

const scanGuestPass = async (req, res) => {
  const parsedPayload = parseQrPayload(req.body?.qrPayload);
  if (!parsedPayload || !mongoose.isValidObjectId(parsedPayload.registrationId)) {
    res.status(400);
    throw new Error("A valid QR payload is required");
  }

  const registration = await eventRegistrationPopulate(
    EventRegistration.findOne({
      _id: parsedPayload.registrationId,
      eventId: req.checkInEvent._id,
      status: { $in: registrationStatuses },
    }),
    true,
  );
  if (
    !registration ||
    !isValidQrToken(parsedPayload.token, registration.qrTokenHash)
  ) {
    res.status(403);
    throw new Error("QR pass is invalid for this event");
  }

  res.json({
    guest: buildGuestPreview(registration),
    alreadyCheckedIn: registration.status === "checked_in",
    checkedInAt: registration.checkedInAt || null,
  });
};

const checkInGuest = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.registrationId)) {
    res.status(400);
    throw new Error("Invalid registration ID");
  }

  const eventId = req.checkInEvent._id;
  const update = {
    $set: {
      status: "checked_in",
      checkedInAt: new Date(),
      checkedInBy: req.user._id,
    },
  };
  const checkedInRegistration = await eventRegistrationPopulate(
    EventRegistration.findOneAndUpdate(
      {
        _id: req.params.registrationId,
        eventId,
        status: "registered",
      },
      update,
      { new: true, runValidators: true },
    ),
  );
  if (checkedInRegistration) {
    res.json({
      guest: buildGuestPreview(checkedInRegistration),
      alreadyCheckedIn: false,
      checkedInAt: checkedInRegistration.checkedInAt,
    });
    return;
  }

  const currentRegistration = await eventRegistrationPopulate(
    EventRegistration.findOne({
      _id: req.params.registrationId,
      eventId,
    }),
  );
  if (!currentRegistration) {
    res.status(404);
    throw new Error("Registration not found");
  }
  if (currentRegistration.status === "checked_in") {
    res.json({
      guest: buildGuestPreview(currentRegistration),
      alreadyCheckedIn: true,
      checkedInAt: currentRegistration.checkedInAt,
    });
    return;
  }

  res.status(409);
  throw new Error("Registration is not eligible for check-in");
};

export {
  checkInGuest,
  getEventGuests,
  getEventStats,
  listAssignedEvents,
  scanGuestPass,
};

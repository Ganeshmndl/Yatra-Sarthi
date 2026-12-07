import mongoose from "mongoose";
import Event from "../models/Event.js";
import GuestInvite from "../models/GuestInvite.js";

const normalizeEmail = (email) => email.trim().toLowerCase();
const normalizePhone = (phone = "") => phone.trim().replace(/[\s\-()]/g, "");
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const parseCsv = (source) => {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (character === '"') {
      if (quoted && source[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (quoted) {
        quoted = false;
      } else if (field.length === 0) {
        quoted = true;
      } else {
        field += character;
      }
    } else if (character === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      if (character === "\r" && source[index + 1] === "\n") index += 1;
    } else {
      field += character;
    }
  }

  if (quoted) {
    throw new Error("CSV contains an unclosed quoted field");
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
};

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
    throw new Error("Guest lists are only available for private events");
  }

  return event;
};

const prepareGuest = (values, eventId, createdBy, source) => {
  if (!values || typeof values !== "object" || Array.isArray(values)) {
    return null;
  }
  const { name, email, phone } = values;
  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    (phone !== undefined && typeof phone !== "string")
  ) {
    return null;
  }

  const trimmedName = name.trim();
  const trimmedEmail = email.trim();
  const trimmedPhone = (phone || "").trim();
  const emailNormalized = normalizeEmail(trimmedEmail);
  if (!trimmedName || trimmedName.length > 120 || !emailPattern.test(emailNormalized)) {
    return null;
  }

  return {
    eventId,
    name: trimmedName,
    email: emailNormalized,
    emailNormalized,
    phone: trimmedPhone,
    phoneNormalized: normalizePhone(trimmedPhone),
    status: "invited",
    source,
    createdBy,
  };
};

const isDuplicateKeyError = (error) =>
  error?.code === 11000 ||
  (error?.writeErrors?.length > 0 &&
    error.writeErrors.every((writeError) => writeError.code === 11000));

const uploadGuestList = async (req, res) => {
  const event = await getPrivateEvent(req.params.eventId, res);
  if (!req.file?.buffer) {
    res.status(400);
    throw new Error("A CSV file is required");
  }

  const source = req.file.buffer.toString("utf8").replace(/^\uFEFF/, "");
  let rows;
  try {
    rows = parseCsv(source);
  } catch (error) {
    res.status(400);
    throw new Error(error.message);
  }

  const headers = rows.shift()?.map((header) => header.trim().toLowerCase()) || [];
  const nameIndex = headers.indexOf("name");
  const emailIndex = headers.indexOf("email");
  const phoneIndex = headers.indexOf("phone");
  if (nameIndex < 0 || emailIndex < 0 || phoneIndex < 0) {
    res.status(400);
    throw new Error("CSV must include name, email, and phone columns");
  }

  let invalidRows = 0;
  let duplicatesSkipped = 0;
  const seenEmails = new Set();
  const candidates = [];
  for (const row of rows) {
    if (row.every((value) => !value.trim())) continue;

    const guest = prepareGuest(
      {
        name: row[nameIndex],
        email: row[emailIndex],
        phone: row[phoneIndex],
      },
      event._id,
      req.user._id,
      "upload",
    );
    if (!guest) {
      invalidRows += 1;
      continue;
    }
    if (seenEmails.has(guest.emailNormalized)) {
      duplicatesSkipped += 1;
      continue;
    }
    seenEmails.add(guest.emailNormalized);
    candidates.push(guest);
  }

  const existingGuests = await GuestInvite.find({
    eventId: event._id,
    emailNormalized: { $in: candidates.map((guest) => guest.emailNormalized) },
  }).select("emailNormalized");
  const existingEmails = new Set(
    existingGuests.map((guest) => guest.emailNormalized),
  );
  const newGuests = candidates.filter((guest) => {
    if (existingEmails.has(guest.emailNormalized)) {
      duplicatesSkipped += 1;
      return false;
    }
    return true;
  });

  let inserted = 0;
  if (newGuests.length > 0) {
    try {
      const createdGuests = await GuestInvite.insertMany(newGuests, {
        ordered: false,
      });
      inserted = createdGuests.length;
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
      const writeErrors = error.writeErrors || [];
      if (writeErrors.length === 0) throw error;
      duplicatesSkipped += writeErrors.length;
      inserted = newGuests.length - writeErrors.length;
    }
  }

  res.status(200).json({ inserted, duplicatesSkipped, invalidRows });
};

const addGuest = async (req, res) => {
  const event = await getPrivateEvent(req.params.eventId, res);
  const guest = prepareGuest(
    req.body,
    event._id,
    req.user._id,
    "manual",
  );
  if (!guest) {
    res.status(400);
    throw new Error("A valid name and email are required");
  }

  try {
    const createdGuest = await GuestInvite.create(guest);
    res.status(201).json({ guest: createdGuest });
  } catch (error) {
    if (!isDuplicateKeyError(error)) throw error;
    res.status(409);
    throw new Error("A guest with this email already exists for this event");
  }
};

const getGuests = async (req, res) => {
  const event = await getPrivateEvent(req.params.eventId, res);
  const filter = { eventId: event._id };
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    const normalizedPhone = normalizePhone(search);
    filter.$or = [
      { name: pattern },
      { email: pattern },
      { emailNormalized: pattern },
      { phone: pattern },
      ...(normalizedPhone ? [{ phoneNormalized: new RegExp(escapeRegex(normalizedPhone), "i") }] : []),
    ];
  }

  const [guests, total] = await Promise.all([
    GuestInvite.find(filter).sort({ createdAt: -1 }),
    GuestInvite.countDocuments(filter),
  ]);
  res.json({ guests, total });
};

const deleteGuest = async (req, res) => {
  const event = await getPrivateEvent(req.params.eventId, res);
  if (!mongoose.isValidObjectId(req.params.guestId)) {
    res.status(400);
    throw new Error("Invalid guest ID");
  }

  const guest = await GuestInvite.findOneAndDelete({
    _id: req.params.guestId,
    eventId: event._id,
  });
  if (!guest) {
    res.status(404);
    throw new Error("Guest not found");
  }

  res.json({ message: "Guest removed" });
};

export { addGuest, deleteGuest, getGuests, uploadGuestList };

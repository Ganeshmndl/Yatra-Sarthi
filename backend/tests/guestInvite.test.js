import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-that-is-long-enough-for-guest-tests";

const [
  { app },
  { default: Event },
  { default: GuestInvite },
  { default: User },
] = await Promise.all([
  import("../server.js"),
  import("../models/Event.js"),
  import("../models/GuestInvite.js"),
  import("../models/User.js"),
]);

const users = new Map();
const events = new Map();
const guests = new Map();
const originalMethods = {
  eventFindById: Event.findById,
  guestCreate: GuestInvite.create,
  guestCountDocuments: GuestInvite.countDocuments,
  guestFind: GuestInvite.find,
  guestFindOneAndDelete: GuestInvite.findOneAndDelete,
  guestInsertMany: GuestInvite.insertMany,
  guestExists: GuestInvite.exists,
  userFindById: User.findById,
};

const idEquals = (left, right) =>
  left?.toString() === right?.toString();

const matchesGuestFilter = (guest, filter) => {
  if (!idEquals(guest.eventId, filter.eventId)) return false;
  if (
    filter.emailNormalized?.$in &&
    !filter.emailNormalized.$in.includes(guest.emailNormalized)
  ) {
    return false;
  }
  if (
    filter._id &&
    !idEquals(guest._id, filter._id)
  ) {
    return false;
  }
  if (
    filter.$or &&
    !filter.$or.some((condition) => {
      const [field, pattern] = Object.entries(condition)[0];
      return pattern.test(guest[field] || "");
    })
  ) {
    return false;
  }
  return true;
};

const createStoredGuest = (values) => {
  const guest = {
    _id: new mongoose.Types.ObjectId(),
    ...values,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  guests.set(guest._id.toString(), guest);
  return guest;
};

User.findById = async (id) => users.get(id.toString()) || null;
Event.findById = async (id) => events.get(id.toString()) || null;
GuestInvite.find = (filter) => {
  const matchingGuests = [...guests.values()].filter((guest) =>
    matchesGuestFilter(guest, filter),
  );
  return {
    select: async () => matchingGuests,
    sort: async () =>
      matchingGuests.sort((left, right) => right.createdAt - left.createdAt),
  };
};
GuestInvite.countDocuments = async (filter) =>
  [...guests.values()].filter((guest) => matchesGuestFilter(guest, filter)).length;
GuestInvite.exists = async (filter) =>
  [...guests.values()].some((guest) => matchesGuestFilter(guest, filter))
    ? { _id: new mongoose.Types.ObjectId() }
    : null;
GuestInvite.create = async (values) => {
  const exists = [...guests.values()].some(
    (guest) =>
      idEquals(guest.eventId, values.eventId) &&
      guest.emailNormalized === values.emailNormalized,
  );
  if (exists) {
    const error = new Error("Duplicate guest");
    error.code = 11000;
    throw error;
  }
  return createStoredGuest(values);
};
GuestInvite.insertMany = async (values) =>
  Promise.all(values.map((value) => GuestInvite.create(value)));
GuestInvite.findOneAndDelete = async (filter) => {
  const guest = [...guests.values()].find((candidate) =>
    matchesGuestFilter(candidate, filter),
  );
  if (guest) guests.delete(guest._id.toString());
  return guest || null;
};

let server;
let baseUrl;
before(async () => {
  const admin = new User({
    _id: new mongoose.Types.ObjectId(),
    name: "Guest List Admin",
    email: "guest-admin@example.test",
    password: "unused-password",
    role: "admin",
  });
  const user = new User({
    _id: new mongoose.Types.ObjectId(),
    name: "Guest List User",
    email: "guest-user@example.test",
    password: "unused-password",
    role: "user",
  });
  users.set(admin._id.toString(), admin);
  users.set(user._id.toString(), user);

  const privateEvent = new Event({
    _id: new mongoose.Types.ObjectId(),
    name: "Private Guest Event",
    province: "Bagmati",
    district: "Kathmandu",
    venue: "Private Hall",
    startDate: new Date("2026-09-10T00:00:00.000Z"),
    capacity: 100,
    visibility: "private",
    status: "active",
  });
  const publicEvent = new Event({
    _id: new mongoose.Types.ObjectId(),
    name: "Public Guest Event",
    province: "Bagmati",
    district: "Kathmandu",
    venue: "Public Hall",
    startDate: new Date("2026-09-11T00:00:00.000Z"),
    capacity: 100,
    visibility: "public",
    status: "active",
  });
  events.set(privateEvent._id.toString(), privateEvent);
  events.set(publicEvent._id.toString(), publicEvent);

  globalThis.guestListTestIds = {
    adminId: admin._id.toString(),
    privateEventId: privateEvent._id.toString(),
    publicEventId: publicEvent._id.toString(),
    userId: user._id.toString(),
  };

  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  Event.findById = originalMethods.eventFindById;
  GuestInvite.create = originalMethods.guestCreate;
  GuestInvite.countDocuments = originalMethods.guestCountDocuments;
  GuestInvite.find = originalMethods.guestFind;
  GuestInvite.findOneAndDelete = originalMethods.guestFindOneAndDelete;
  GuestInvite.insertMany = originalMethods.guestInsertMany;
  GuestInvite.exists = originalMethods.guestExists;
  User.findById = originalMethods.userFindById;
  await new Promise((resolve) => server.close(resolve));
});

const tokenFor = (userId, role) =>
  jwt.sign({ id: userId, role }, process.env.JWT_SECRET);
const adminHeaders = () => ({
  Authorization: `Bearer ${tokenFor(globalThis.guestListTestIds.adminId, "admin")}`,
});
const request = async (path, options = {}) => {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });
  return { response, body: await response.json() };
};
const uploadCsv = async (eventId, csv, headers = adminHeaders()) => {
  const form = new FormData();
  form.append("file", new Blob([csv], { type: "text/csv" }), "guests.csv");
  const response = await fetch(
    `${baseUrl}/api/admin/events/${eventId}/guest-list/upload`,
    { method: "POST", headers, body: form },
  );
  return { response, body: await response.json() };
};

test("admin CSV upload normalizes guests and skips duplicate emails", async () => {
  const { privateEventId } = globalThis.guestListTestIds;
  const result = await uploadCsv(
    privateEventId,
    [
      "name,email,phone",
      '  Casey Lane , CASEY@Example.Test , (987) 654-3210 ',
      "Casey Duplicate,casey@example.test,9870000000",
      "Missing Email,,9871111111",
    ].join("\r\n"),
  );

  assert.equal(result.response.status, 200);
  assert.deepEqual(result.body, {
    inserted: 1,
    duplicatesSkipped: 1,
    invalidRows: 1,
  });
  const storedGuest = [...guests.values()][0];
  assert.equal(storedGuest.name, "Casey Lane");
  assert.equal(storedGuest.email, "casey@example.test");
  assert.equal(storedGuest.emailNormalized, "casey@example.test");
  assert.equal(storedGuest.phone, "(987) 654-3210");
  assert.equal(storedGuest.phoneNormalized, "9876543210");
  assert.equal(storedGuest.status, "invited");
  assert.equal(storedGuest.source, "upload");
});

test("same-event duplicate upload and duplicate manual add are reported", async () => {
  const { privateEventId } = globalThis.guestListTestIds;
  const upload = await uploadCsv(
    privateEventId,
    "name,email,phone\nCasey Again,casey@example.test,9876543210",
  );
  assert.equal(upload.body.inserted, 0);
  assert.equal(upload.body.duplicatesSkipped, 1);
  assert.equal(guests.size, 1);

  const manual = await request(
    `/api/admin/events/${privateEventId}/guests`,
    {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify({
        name: "Morgan Guest",
        email: "  MORGAN@Example.Test ",
        phone: " (555) 123-4567 ",
      }),
    },
  );
  assert.equal(manual.response.status, 201);
  assert.equal(manual.body.guest.emailNormalized, "morgan@example.test");
  assert.equal(manual.body.guest.phoneNormalized, "5551234567");
  assert.equal(manual.body.guest.source, "manual");

  const duplicateManual = await request(
    `/api/admin/events/${privateEventId}/guests`,
    {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify({
        name: "Duplicate Morgan",
        email: "morgan@example.test",
        phone: "",
      }),
    },
  );
  assert.equal(duplicateManual.response.status, 409);
  assert.match(duplicateManual.body.message, /already exists/i);
});

test("guest list can be searched by name, email, and normalized phone", async () => {
  const { privateEventId } = globalThis.guestListTestIds;
  for (const search of ["Morgan", "morgan@example", "555-123"]) {
    const result = await request(
      `/api/admin/events/${privateEventId}/guests?search=${encodeURIComponent(search)}`,
      { headers: adminHeaders() },
    );
    assert.equal(result.response.status, 200);
    assert.equal(result.body.total, 1);
    assert.equal(result.body.guests[0].emailNormalized, "morgan@example.test");
  }

  const empty = await request(
    `/api/admin/events/${globalThis.guestListTestIds.publicEventId}/guests`,
    { headers: adminHeaders() },
  );
  assert.equal(empty.response.status, 400);
});

test("a private event with no guests has a valid empty guest list", async () => {
  const emptyEvent = new Event({
    _id: new mongoose.Types.ObjectId(),
    name: "Empty Private Guest Event",
    province: "Bagmati",
    district: "Kathmandu",
    venue: "Quiet Hall",
    startDate: new Date("2026-09-12T00:00:00.000Z"),
    capacity: 100,
    visibility: "private",
    status: "active",
  });
  events.set(emptyEvent._id.toString(), emptyEvent);

  const result = await request(
    `/api/admin/events/${emptyEvent._id}/guests`,
    { headers: adminHeaders() },
  );
  assert.equal(result.response.status, 200);
  assert.deepEqual(result.body, { guests: [], total: 0 });
});

test("public events and non-admin users cannot access guest-list APIs", async () => {
  const { publicEventId, privateEventId, userId } = globalThis.guestListTestIds;
  const publicUpload = await uploadCsv(
    publicEventId,
    "name,email,phone\nCasey,casey@example.test,123",
  );
  assert.equal(publicUpload.response.status, 400);
  assert.match(publicUpload.body.message, /private events/i);

  const denied = await request(
    `/api/admin/events/${privateEventId}/guests`,
    {
      headers: {
        Authorization: `Bearer ${tokenFor(userId, "user")}`,
      },
    },
  );
  assert.equal(denied.response.status, 403);
});

test("admin can remove a guest from the private event list", async () => {
  const { privateEventId } = globalThis.guestListTestIds;
  const guest = [...guests.values()].find(
    (storedGuest) => storedGuest.emailNormalized === "morgan@example.test",
  );
  const result = await request(
    `/api/admin/events/${privateEventId}/guests/${guest._id}`,
    { method: "DELETE", headers: adminHeaders() },
  );
  assert.equal(result.response.status, 200);
  assert.equal(guests.has(guest._id.toString()), false);
});

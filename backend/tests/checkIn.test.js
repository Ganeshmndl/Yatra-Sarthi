import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { after, before, test } from "node:test";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-that-is-long-enough-for-checkin-tests";

const [
  { app },
  { default: Event },
  { default: EventRegistration },
  { default: GuestInvite },
  { default: User },
] = await Promise.all([
  import("../server.js"),
  import("../models/Event.js"),
  import("../models/EventRegistration.js"),
  import("../models/GuestInvite.js"),
  import("../models/User.js"),
]);

const events = new Map();
const users = new Map();
const invites = new Map();
const registrations = new Map();
const originalMethods = {
  eventFind: Event.find,
  eventFindOne: Event.findOne,
  eventFindByIdAndUpdate: Event.findByIdAndUpdate,
  userFindById: User.findById,
  userFindOne: User.findOne,
  registrationCountDocuments: EventRegistration.countDocuments,
  registrationFind: EventRegistration.find,
  registrationFindOne: EventRegistration.findOne,
  registrationFindOneAndUpdate: EventRegistration.findOneAndUpdate,
  guestCountDocuments: GuestInvite.countDocuments,
  guestFind: GuestInvite.find,
};

const idEquals = (left, right) => left?.toString() === right?.toString();
const query = (value) => ({
  select() {
    return this;
  },
  populate() {
    return this;
  },
  sort() {
    return this;
  },
  then(resolve, reject) {
    return Promise.resolve(value).then(resolve, reject);
  },
});
const matchesStatus = (actual, statusFilter) =>
  !statusFilter ||
  (statusFilter.$in ? statusFilter.$in.includes(actual) : statusFilter === actual);

User.findById = async (id) => users.get(id.toString()) || null;
User.findOne = async (filter) =>
  [...users.values()].find(
    (user) =>
      idEquals(user._id, filter._id) &&
      (!filter.role || user.role === filter.role),
  ) || null;
Event.find = (filter) =>
  query(
    [...events.values()].filter(
      (event) =>
        event.visibility === filter.visibility &&
        event.checkInStaffIds.some((id) => idEquals(id, filter.checkInStaffIds)),
    ),
  );
Event.findOne = async (filter) => {
  const event = events.get(filter._id.toString());
  return event &&
    event.visibility === filter.visibility &&
    event.checkInStaffIds.some((id) => idEquals(id, filter.checkInStaffIds))
    ? event
    : null;
};
Event.findByIdAndUpdate = (id, update) => {
  const event = events.get(id.toString());
  if (event) {
    if (update.$addToSet?.checkInStaffIds) {
      const staffId = update.$addToSet.checkInStaffIds;
      if (!event.checkInStaffIds.some((existing) => idEquals(existing, staffId))) {
        event.checkInStaffIds.push(staffId);
      }
    }
    if (update.$pull?.checkInStaffIds) {
      event.checkInStaffIds = event.checkInStaffIds.filter(
        (staffId) => !idEquals(staffId, update.$pull.checkInStaffIds),
      );
    }
  }
  return query(event || null);
};
EventRegistration.countDocuments = async (filter) =>
  [...registrations.values()].filter(
    (registration) =>
      idEquals(registration.eventId, filter.eventId) &&
      matchesStatus(registration.status, filter.status),
  ).length;
EventRegistration.find = (filter) =>
  query(
    [...registrations.values()].filter(
      (registration) =>
        idEquals(registration.eventId, filter.eventId) &&
        matchesStatus(registration.status, filter.status),
    ),
  );
EventRegistration.findOne = (filter) =>
  query(
    [...registrations.values()].find(
      (registration) =>
        idEquals(registration._id, filter._id) &&
        idEquals(registration.eventId, filter.eventId),
    ) || null,
  );
EventRegistration.findOneAndUpdate = (filter, update) => {
  const registration = [...registrations.values()].find(
    (item) =>
      idEquals(item._id, filter._id) &&
      idEquals(item.eventId, filter.eventId) &&
      item.status === filter.status,
  );
  if (registration) Object.assign(registration, update.$set);
  return query(registration || null);
};
GuestInvite.countDocuments = async (filter) =>
  [...invites.values()].filter(
    (invite) =>
      idEquals(invite.eventId, filter.eventId) &&
      (!filter.status || invite.status === filter.status),
  ).length;
GuestInvite.find = (filter) =>
  query(
    [...invites.values()].filter(
      (invite) =>
        idEquals(invite.eventId, filter.eventId) &&
        (!filter.status || invite.status === filter.status),
    ),
  );

const addEvent = ({ visibility = "private", staffIds = [] } = {}) => {
  const event = {
    _id: new mongoose.Types.ObjectId(),
    name: `Check-In Event ${events.size + 1}`,
    venue: "Saarthi Hall",
    province: "Bagmati",
    district: "Kathmandu",
    startDate: new Date("2026-10-10T00:00:00.000Z"),
    endDate: new Date("2026-10-11T00:00:00.000Z"),
    status: "active",
    visibility,
    checkInStaffIds: [...staffIds],
  };
  events.set(event._id.toString(), event);
  return event;
};
const addUser = (role = "user") => {
  const user = {
    _id: new mongoose.Types.ObjectId(),
    name: `Check-In User ${users.size + 1}`,
    email: `checkin-${users.size + 1}@example.test`,
    userCode: `YS-${String(users.size + 1).padStart(6, "0")}`,
    role,
    isActive: true,
  };
  users.set(user._id.toString(), user);
  return user;
};
const addInvite = (eventId, { status = "invited", phone = "" } = {}) => {
  const invite = {
    _id: new mongoose.Types.ObjectId(),
    eventId,
    name: `Invite ${invites.size + 1}`,
    email: `invite-${invites.size + 1}@example.test`,
    phone,
    status,
  };
  invites.set(invite._id.toString(), invite);
  return invite;
};
const addRegistration = (
  eventId,
  user,
  { invite = null, status = "registered", checkedInAt = null, token = "valid-token" } = {},
) => {
  const registration = {
    _id: new mongoose.Types.ObjectId(),
    eventId,
    userId: user,
    inviteId: invite,
    status,
    checkedInAt,
    checkedInBy: null,
    qrTokenHash: createHash("sha256").update(token).digest("hex"),
  };
  registrations.set(registration._id.toString(), registration);
  return { registration, token };
};

let server;
let baseUrl;
before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  Event.find = originalMethods.eventFind;
  Event.findOne = originalMethods.eventFindOne;
  Event.findByIdAndUpdate = originalMethods.eventFindByIdAndUpdate;
  User.findById = originalMethods.userFindById;
  User.findOne = originalMethods.userFindOne;
  EventRegistration.countDocuments = originalMethods.registrationCountDocuments;
  EventRegistration.find = originalMethods.registrationFind;
  EventRegistration.findOne = originalMethods.registrationFindOne;
  EventRegistration.findOneAndUpdate =
    originalMethods.registrationFindOneAndUpdate;
  GuestInvite.countDocuments = originalMethods.guestCountDocuments;
  GuestInvite.find = originalMethods.guestFind;
  await new Promise((resolve) => server.close(resolve));
});

const requestAs = async (user, path, options = {}) => {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${jwt.sign(
        { id: user._id.toString(), role: user.role },
        process.env.JWT_SECRET,
      )}`,
      ...options.headers,
    },
  });
  return { response, body: await response.json() };
};

test("admin assigns and removes Check-In Staff and rejects other roles", async () => {
  const event = addEvent();
  const admin = addUser("admin");
  const staff = addUser("checkin_staff");
  const regularUser = addUser("user");

  const assigned = await requestAs(
    admin,
    `/api/admin/events/${event._id}/assign-checkin-staff`,
    { method: "PATCH", body: JSON.stringify({ staffId: staff._id }) },
  );
  assert.equal(assigned.response.status, 200);
  assert.equal(event.checkInStaffIds.length, 1);
  assert.ok(idEquals(event.checkInStaffIds[0], staff._id));

  const rejected = await requestAs(
    admin,
    `/api/admin/events/${event._id}/assign-checkin-staff`,
    { method: "PATCH", body: JSON.stringify({ staffId: regularUser._id }) },
  );
  assert.equal(rejected.response.status, 404);

  const removed = await requestAs(
    admin,
    `/api/admin/events/${event._id}/assign-checkin-staff`,
    {
      method: "PATCH",
      body: JSON.stringify({ staffId: staff._id, action: "remove" }),
    },
  );
  assert.equal(removed.response.status, 200);
  assert.equal(event.checkInStaffIds.length, 0);
});

test("Check-In Staff can list assigned private events but cannot access unassigned events", async () => {
  const staff = addUser("checkin_staff");
  const assigned = addEvent({ staffIds: [staff._id] });
  const unassigned = addEvent();
  addEvent({ visibility: "public", staffIds: [staff._id] });

  const list = await requestAs(staff, "/api/checkin/events");
  assert.equal(list.response.status, 200);
  assert.deepEqual(
    list.body.events.map((event) => event.eventId),
    [assigned._id.toString()],
  );

  const denied = await requestAs(
    staff,
    `/api/checkin/events/${unassigned._id}/stats`,
  );
  assert.equal(denied.response.status, 403);
});

test("QR scan previews guests without check-in and rejects wrong tokens or events", async () => {
  const staff = addUser("checkin_staff");
  const event = addEvent({ staffIds: [staff._id] });
  const otherEvent = addEvent({ staffIds: [staff._id] });
  const user = addUser();
  const { registration, token } = addRegistration(event._id, user);
  const { registration: otherRegistration, token: otherToken } =
    addRegistration(otherEvent._id, user, { token: "other-event-token" });

  const scanned = await requestAs(staff, `/api/checkin/events/${event._id}/scan`, {
    method: "POST",
    body: JSON.stringify({
      qrPayload: `YS1.${registration._id}.${token}`,
    }),
  });
  assert.equal(scanned.response.status, 200);
  assert.equal(scanned.body.guest.userCode, user.userCode);
  assert.equal(scanned.body.alreadyCheckedIn, false);
  assert.equal(registration.status, "registered");
  assert.equal("qrTokenHash" in scanned.body, false);

  const wrongToken = await requestAs(
    staff,
    `/api/checkin/events/${event._id}/scan`,
    {
      method: "POST",
      body: JSON.stringify({
        qrPayload: `YS1.${registration._id}.incorrect-token`,
      }),
    },
  );
  assert.equal(wrongToken.response.status, 403);

  const wrongEvent = await requestAs(
    staff,
    `/api/checkin/events/${event._id}/scan`,
    {
      method: "POST",
      body: JSON.stringify({
        qrPayload: `YS1.${otherRegistration._id}.${otherToken}`,
      }),
    },
  );
  assert.equal(wrongEvent.response.status, 403);
});

test("manual check-in is idempotent and preserves the first checked-in timestamp", async () => {
  const staff = addUser("checkin_staff");
  const event = addEvent({ staffIds: [staff._id] });
  const user = addUser();
  const { registration } = addRegistration(event._id, user);

  const first = await requestAs(
    staff,
    `/api/checkin/events/${event._id}/registrations/${registration._id}/check-in`,
    { method: "POST" },
  );
  assert.equal(first.response.status, 200);
  assert.equal(first.body.alreadyCheckedIn, false);
  const firstCheckedInAt = registration.checkedInAt;
  assert.ok(firstCheckedInAt instanceof Date);
  assert.ok(idEquals(registration.checkedInBy, staff._id));

  const second = await requestAs(
    staff,
    `/api/checkin/events/${event._id}/registrations/${registration._id}/check-in`,
    { method: "POST" },
  );
  assert.equal(second.response.status, 200);
  assert.equal(second.body.alreadyCheckedIn, true);
  assert.equal(registration.checkedInAt, firstCheckedInAt);
});

test("stats and guest search include registration, phone, and userCode data", async () => {
  const staff = addUser("checkin_staff");
  const event = addEvent({ staffIds: [staff._id] });
  addInvite(event._id, { phone: "+977 981-234-5678" });
  const registeredInvite = addInvite(event._id, { status: "registered" });
  const registeredUser = addUser();
  addRegistration(event._id, registeredUser, {
    invite: registeredInvite,
    status: "checked_in",
    checkedInAt: new Date(),
  });

  const stats = await requestAs(staff, `/api/checkin/events/${event._id}/stats`);
  assert.equal(stats.response.status, 200);
  assert.deepEqual(stats.body, {
    invitedTotal: 2,
    registeredTotal: 1,
    checkedInTotal: 1,
    remainingRegistered: 0,
    invitedNotRegistered: 1,
  });

  const phoneSearch = await requestAs(
    staff,
    `/api/checkin/events/${event._id}/guests?search=981234`,
  );
  assert.equal(phoneSearch.response.status, 200);
  assert.equal(phoneSearch.body.guests.length, 1);
  assert.equal(phoneSearch.body.guests[0].status, "invited");

  const userCodeSearch = await requestAs(
    staff,
    `/api/checkin/events/${event._id}/guests?search=${registeredUser.userCode}`,
  );
  assert.equal(userCodeSearch.response.status, 200);
  assert.equal(userCodeSearch.body.guests.length, 1);
  assert.equal(userCodeSearch.body.guests[0].userCode, registeredUser.userCode);
  assert.equal(userCodeSearch.body.guests[0].status, "checked_in");
});

test("Check-In Staff cannot access reports, SOS, event selection, or admin APIs", async () => {
  const staff = addUser("checkin_staff");
  for (const path of [
    "/api/missing-reports",
    "/api/found-reports",
    "/api/sos-requests",
    "/api/auth/select-event",
    "/api/admin/users",
  ]) {
    const result = await requestAs(staff, path, {
      method: path.endsWith("select-event") ? "PUT" : "GET",
      body: path.endsWith("select-event") ? JSON.stringify({}) : undefined,
    });
    assert.equal(result.response.status, 403, path);
  }
});

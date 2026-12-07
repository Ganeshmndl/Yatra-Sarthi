import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { after, before, test } from "node:test";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-that-is-long-enough-for-registration-tests";

const [
  { app },
  { default: Event },
  { default: EventRegistration },
  { default: GuestInvite },
  { default: User },
  { default: FoundReport },
  { default: MissingReport },
  { default: SOSRequest },
] = await Promise.all([
  import("../server.js"),
  import("../models/Event.js"),
  import("../models/EventRegistration.js"),
  import("../models/GuestInvite.js"),
  import("../models/User.js"),
  import("../models/FoundReport.js"),
  import("../models/MissingReport.js"),
  import("../models/SOSRequest.js"),
]);

const events = new Map();
const users = new Map();
const invites = new Map();
const registrations = new Map();
const originalMethods = {
  eventFindById: Event.findById,
  registrationCreate: EventRegistration.create,
  registrationFindOne: EventRegistration.findOne,
  guestCountDocuments: GuestInvite.countDocuments,
  guestFind: GuestInvite.find,
  guestFindById: GuestInvite.findById,
  guestFindOne: GuestInvite.findOne,
  guestFindOneAndUpdate: GuestInvite.findOneAndUpdate,
  userFindById: User.findById,
  foundReportExists: FoundReport.exists,
  missingReportExists: MissingReport.exists,
  sosRequestExists: SOSRequest.exists,
};

const idEquals = (left, right) => left?.toString() === right?.toString();
const duplicateKeyError = () => Object.assign(new Error("Duplicate key"), { code: 11000 });

User.findById = async (id) => users.get(id.toString()) || null;
Event.findById = async (id) => events.get(id.toString()) || null;
FoundReport.exists = async () => null;
MissingReport.exists = async () => null;
SOSRequest.exists = async () => null;
GuestInvite.countDocuments = async ({ eventId }) =>
  [...invites.values()].filter((invite) => idEquals(invite.eventId, eventId)).length;
GuestInvite.findOne = async (filter) =>
  [...invites.values()].find(
    (invite) =>
      idEquals(invite.eventId, filter.eventId) &&
      invite.emailNormalized === filter.emailNormalized,
  ) || null;
GuestInvite.find = (filter) => {
  const found = [...invites.values()].filter((invite) => {
    if (!idEquals(invite.eventId, filter.eventId)) return false;
    if (filter.phoneNormalized instanceof RegExp) {
      return filter.phoneNormalized.test(invite.phoneNormalized || "");
    }
    return true;
  });
  return Promise.resolve(found);
};
GuestInvite.findById = async (id) => invites.get(id.toString()) || null;
GuestInvite.findOneAndUpdate = async (filter, update) => {
  const invite = invites.get(filter._id.toString());
  if (
    !invite ||
    (filter.status && invite.status !== filter.status) ||
    (filter.registeredUserId &&
      !idEquals(invite.registeredUserId, filter.registeredUserId))
  ) {
    return null;
  }
  Object.assign(invite, update.$set);
  return invite;
};
EventRegistration.findOne = async (filter) =>
  [...registrations.values()].find(
    (registration) =>
      idEquals(registration.eventId, filter.eventId) &&
      idEquals(registration.userId, filter.userId),
  ) || null;
EventRegistration.create = async (values) => {
  const alreadyRegistered = [...registrations.values()].some(
    (registration) =>
      idEquals(registration.eventId, values.eventId) &&
      (idEquals(registration.userId, values.userId) ||
        (values.inviteId && idEquals(registration.inviteId, values.inviteId))),
  );
  if (alreadyRegistered) throw duplicateKeyError();

  const registration = {
    _id: values._id || new mongoose.Types.ObjectId(),
    ...values,
    checkedInAt: null,
    checkedInBy: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    async save() {
      registrations.set(this._id.toString(), this);
      return this;
    },
  };
  registrations.set(registration._id.toString(), registration);
  return registration;
};

const addEvent = (visibility = "private") => {
  const event = new Event({
    _id: new mongoose.Types.ObjectId(),
    name: `Registration ${events.size + 1}`,
    province: "Bagmati",
    district: "Kathmandu",
    venue: "Saarthi Hall",
    startDate: new Date("2026-10-10T00:00:00.000Z"),
    capacity: 100,
    visibility,
    status: "active",
  });
  events.set(event._id.toString(), event);
  return event;
};

const addUser = (role = "user") => {
  const user = new User({
    _id: new mongoose.Types.ObjectId(),
    name: `Registration User ${users.size + 1}`,
    email: `registration-${users.size + 1}@example.test`,
    password: "unused-password",
    userCode: `YS-${String(users.size + 1).padStart(6, "0")}`,
    role,
  });
  user.save = async () => user;
  users.set(user._id.toString(), user);
  return user;
};

const addInvite = (eventId, { email, phone = "", status = "invited", userId = null } = {}) => {
  const invite = {
    _id: new mongoose.Types.ObjectId(),
    eventId,
    name: "Invited Guest",
    email,
    emailNormalized: email.toLowerCase(),
    phone,
    phoneNormalized: phone,
    status,
    source: "manual",
    createdBy: new mongoose.Types.ObjectId(),
    registeredUserId: userId,
    registrationId: null,
  };
  invites.set(invite._id.toString(), invite);
  return invite;
};

let server;
let baseUrl;
before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  Event.findById = originalMethods.eventFindById;
  EventRegistration.create = originalMethods.registrationCreate;
  EventRegistration.findOne = originalMethods.registrationFindOne;
  GuestInvite.countDocuments = originalMethods.guestCountDocuments;
  GuestInvite.find = originalMethods.guestFind;
  GuestInvite.findById = originalMethods.guestFindById;
  GuestInvite.findOne = originalMethods.guestFindOne;
  GuestInvite.findOneAndUpdate = originalMethods.guestFindOneAndUpdate;
  User.findById = originalMethods.userFindById;
  FoundReport.exists = originalMethods.foundReportExists;
  MissingReport.exists = originalMethods.missingReportExists;
  SOSRequest.exists = originalMethods.sosRequestExists;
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
const register = (user, eventId, identifier) =>
  requestAs(user, `/api/events/${eventId}/private-register`, {
    method: "POST",
    body: JSON.stringify(
      identifier === undefined ? {} : { identifier },
    ),
  });

test("invited email registration fills private slot and returns a hashed-token QR payload", async () => {
  const event = addEvent();
  const user = addUser();
  const invite = addInvite(event._id, {
    email: "guest@example.test",
    phone: "5551234567",
  });

  const result = await register(user, event._id, " GUEST@Example.Test ");
  assert.equal(result.response.status, 201);
  assert.equal(user.privateEventId.toString(), event._id.toString());
  assert.equal(user.activeEventId.toString(), event._id.toString());
  assert.equal(user.eventId.toString(), event._id.toString());
  assert.ok(user.privateSelectedAt);
  assert.ok(user.privateNextSwitchAt);
  assert.equal(invite.status, "registered");
  assert.equal(invite.registeredUserId.toString(), user._id.toString());
  assert.equal(invite.registrationId.toString(), result.body.registration.id);

  const [prefix, registrationId, token] = result.body.qrPayload.split(".");
  assert.equal(prefix, "YS1");
  assert.equal(registrationId, result.body.registration.id);
  assert.equal(result.body.qrPayload.includes(user.name), false);
  assert.equal(result.body.qrPayload.includes(user.email), false);
  assert.equal(result.body.qrPayload.includes(user.userCode), false);
  assert.equal(result.body.qrPayload.includes(invite.phone), false);
  const registration = registrations.get(registrationId);
  assert.equal(
    registration.qrTokenHash,
    createHash("sha256").update(token).digest("hex"),
  );
  assert.equal(JSON.stringify(result.body).includes("qrTokenHash"), false);
});

test("phone registration matches an invite despite country-code differences", async () => {
  const event = addEvent();
  const user = addUser();
  addInvite(event._id, {
    email: "phone-guest@example.test",
    phone: "+977981.234.5678",
  });

  const result = await register(user, event._id, "981-234-5678");
  assert.equal(result.response.status, 201);
  assert.equal(result.body.registration.status, "registered");
});

test("ambiguous phone matches request email and unknown identifiers are forbidden", async () => {
  const event = addEvent();
  const user = addUser();
  addInvite(event._id, {
    email: "phone-one@example.test",
    phone: "+9779812345678",
  });
  addInvite(event._id, {
    email: "phone-two@example.test",
    phone: "+19812345678",
  });

  const ambiguous = await register(user, event._id, "9812345678");
  assert.equal(ambiguous.response.status, 409);
  assert.match(ambiguous.body.message, /use email/i);

  const notInvited = await register(user, event._id, "nobody@example.test");
  assert.equal(notInvited.response.status, 403);
});

test("private events with no guest list allow registration without an identifier", async () => {
  const event = addEvent();
  const user = addUser();
  const registrationCount = registrations.size;

  const result = await register(user, event._id);
  assert.equal(result.response.status, 201);
  assert.equal(result.body.registration.status, "registered");
  assert.equal(registrations.size, registrationCount + 1);
});

test("public events and non-user roles cannot use private registration", async () => {
  const publicEvent = addEvent("public");
  const eventUser = addUser();
  const publicResult = await register(eventUser, publicEvent._id);
  assert.equal(publicResult.response.status, 400);
  assert.match(publicResult.body.message, /normal event selection/i);

  const privateEvent = addEvent();
  const admin = addUser("admin");
  const adminResult = await register(admin, privateEvent._id);
  assert.equal(adminResult.response.status, 403);
});

test("an invite already used by another user returns conflict", async () => {
  const event = addEvent();
  const otherUser = addUser();
  const user = addUser();
  const registrationCount = registrations.size;
  addInvite(event._id, {
    email: "used@example.test",
    status: "registered",
    userId: otherUser._id,
  });

  const result = await register(user, event._id, "used@example.test");
  assert.equal(result.response.status, 409);
  assert.equal(registrations.size, registrationCount);
});

test("locked private-slot replacement is rejected before registration creation", async () => {
  const currentEvent = addEvent();
  const targetEvent = addEvent();
  const user = addUser();
  user.privateEventId = currentEvent._id;
  user.activeEventId = currentEvent._id;
  user.eventId = currentEvent._id;
  user.privateSelectedAt = new Date(Date.now() - 60 * 60 * 1000);
  user.privateNextSwitchAt = new Date(Date.now() + 5 * 60 * 60 * 1000);
  user.privateCorrectionUsed = true;
  const registrationCount = registrations.size;

  const result = await register(user, targetEvent._id);
  assert.equal(result.response.status, 403);
  assert.ok(result.body.remainingSeconds > 0);
  assert.equal(result.body.slot, "private");
  assert.equal(registrations.size, registrationCount);
  assert.equal(user.privateEventId.toString(), currentEvent._id.toString());
});

test("repeat registration rotates QR token and my-pass omits the token hash", async () => {
  const event = addEvent();
  const user = addUser();
  const registrationCount = registrations.size;
  addInvite(event._id, { email: "repeat@example.test" });
  const first = await register(user, event._id, "repeat@example.test");
  const selectedAt = user.privateSelectedAt.toISOString();
  const second = await register(user, event._id, "repeat@example.test");
  assert.equal(second.response.status, 200);
  assert.notEqual(first.body.qrPayload, second.body.qrPayload);
  assert.equal(user.privateSelectedAt.toISOString(), selectedAt);
  assert.equal(registrations.size, registrationCount + 1);
  const registration = [...registrations.values()].at(-1);
  const firstToken = first.body.qrPayload.split(".")[2];
  const secondToken = second.body.qrPayload.split(".")[2];
  assert.notEqual(
    registration.qrTokenHash,
    createHash("sha256").update(firstToken).digest("hex"),
  );
  assert.equal(
    registration.qrTokenHash,
    createHash("sha256").update(secondToken).digest("hex"),
  );

  const pass = await requestAs(
    user,
    `/api/events/${event._id}/my-pass`,
  );
  assert.equal(pass.response.status, 200);
  assert.equal(pass.body.registration.status, "registered");
  assert.equal(pass.body.user.userCode, user.userCode);
  assert.equal(pass.body.user.name, user.name);
  assert.equal(pass.body.event.name, event.name);
  assert.equal("qrTokenHash" in pass.body.registration, false);
});

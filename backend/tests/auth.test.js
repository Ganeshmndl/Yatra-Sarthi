import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-that-is-long-enough-for-auth-tests";

const [
  { app },
  { default: Event },
  { default: User },
  roleMiddleware,
  { default: MissingReport },
  { default: FoundReport },
  { default: SOSRequest },
] = await Promise.all([
  import("../server.js"),
  import("../models/Event.js"),
  import("../models/User.js"),
  import("../middleware/roleMiddleware.js"),
  import("../models/MissingReport.js"),
  import("../models/FoundReport.js"),
  import("../models/SOSRequest.js"),
]);

const users = new Map();
const events = new Map();
const activityRecords = {
  missing: [],
  found: [],
  sos: [],
};
const matchesActivityQuery = (record, query) =>
  record.userId.toString() === query.userId.toString() &&
  record.eventId.toString() === query.eventId.toString() &&
  record.createdAt > query.createdAt.$gt;
const originalMethods = {
  eventCreate: Event.create,
  eventDelete: Event.findByIdAndDelete,
  eventFind: Event.find,
  eventFindById: Event.findById,
  eventUpdate: Event.findByIdAndUpdate,
  userCreate: User.create,
  userFindById: User.findById,
  userFindByIdAndUpdate: User.findByIdAndUpdate,
  userFindOne: User.findOne,
  userUpdateMany: User.updateMany,
  missingReportExists: MissingReport.exists,
  foundReportExists: FoundReport.exists,
  sosRequestExists: SOSRequest.exists,
};

const makeQuery = (value) => ({
  select: async () => value,
  then: (resolve, reject) => Promise.resolve(value).then(resolve, reject),
});

User.findOne = ({ email }) => makeQuery(users.get(email) || null);
User.findById = async (id) =>
  [...users.values()].find((user) => user._id.toString() === id) || null;
User.findByIdAndUpdate = (id, update) => {
  const updatedUser = [...users.values()].find(
    (candidate) => candidate._id.toString() === id.toString(),
  );
  if (updatedUser) Object.assign(updatedUser, update.$set || update);
  return {
    select() {
      return this;
    },
    populate() {
      return this;
    },
    then(resolve, reject) {
      return Promise.resolve(updatedUser).then(resolve, reject);
    },
  };
};
User.create = async ({ name, email, password, role }) => {
  const user = new User({
    _id: new mongoose.Types.ObjectId(),
    name,
    email,
    password: await bcrypt.hash(password, 4),
    role,
  });
  user.save = async () => user;
  users.set(email, user);
  return user;
};
User.updateMany = async (filter, update) => {
  const eventIds = (filter.$or || [{ eventId: filter.eventId }])
    .map((condition) => Object.values(condition)[0])
    .filter(Boolean);
  for (const user of users.values()) {
    if (
      !eventIds.some((eventId) =>
        [
          user.eventId,
          user.activeEventId,
          user.publicEventId,
          user.privateEventId,
        ].some((selectedId) => selectedId?.toString() === eventId.toString()),
      )
    ) {
      continue;
    }

    const activeId = user.activeEventId || user.eventId;
    const activeDeleted = eventIds.some(
      (eventId) => activeId?.toString() === eventId.toString(),
    );
    if (
      user.publicEventId &&
      eventIds.some((eventId) => user.publicEventId.toString() === eventId.toString())
    ) {
      user.publicEventId = null;
      user.publicSelectedAt = null;
      user.publicNextSwitchAt = null;
      user.publicCorrectionUsed = false;
    }
    if (
      user.privateEventId &&
      eventIds.some((eventId) => user.privateEventId.toString() === eventId.toString())
    ) {
      user.privateEventId = null;
      user.privateSelectedAt = null;
      user.privateNextSwitchAt = null;
      user.privateCorrectionUsed = false;
    }
    if (activeDeleted) {
      user.activeEventId = user.publicEventId || user.privateEventId || null;
      user.eventId = user.activeEventId;
      const prefix =
        user.activeEventId === user.privateEventId ? "private" : "public";
      user.eventSelectedAt = user.activeEventId
        ? user[`${prefix}SelectedAt`]
        : null;
      user.nextEventSwitchAt = user.activeEventId
        ? user[`${prefix}NextSwitchAt`]
        : null;
      user.eventSwitchCorrectionUsed = user.activeEventId
        ? user[`${prefix}CorrectionUsed`]
        : false;
    }
  }
};
Event.find = () => ({
  sort: async () => [...events.values()],
});
Event.findById = async (id) => events.get(id.toString()) || null;
Event.create = async (details) => {
  const event = new Event({
    _id: new mongoose.Types.ObjectId(),
    ...details,
  });
  event.save = async () => event;
  events.set(event._id.toString(), event);
  return event;
};
Event.findByIdAndUpdate = async (id, details) => {
  const event = events.get(id.toString());
  if (!event) return null;
  Object.assign(event, details);
  return event;
};
Event.findByIdAndDelete = async (id) => {
  const event = events.get(id.toString());
  events.delete(id.toString());
  return event || null;
};
MissingReport.exists = async (query) =>
  activityRecords.missing.find((record) =>
    matchesActivityQuery(record, query),
  ) || null;
FoundReport.exists = async (query) =>
  activityRecords.found.find((record) =>
    matchesActivityQuery(record, query),
  ) || null;
SOSRequest.exists = async (query) =>
  activityRecords.sos.find((record) =>
    matchesActivityQuery(record, query),
  ) || null;

let server;
let baseUrl;

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  Event.create = originalMethods.eventCreate;
  Event.findByIdAndDelete = originalMethods.eventDelete;
  Event.find = originalMethods.eventFind;
  Event.findById = originalMethods.eventFindById;
  Event.findByIdAndUpdate = originalMethods.eventUpdate;
  User.create = originalMethods.userCreate;
  User.findById = originalMethods.userFindById;
  User.findByIdAndUpdate = originalMethods.userFindByIdAndUpdate;
  User.findOne = originalMethods.userFindOne;
  User.updateMany = originalMethods.userUpdateMany;
  MissingReport.exists = originalMethods.missingReportExists;
  FoundReport.exists = originalMethods.foundReportExists;
  SOSRequest.exists = originalMethods.sosRequestExists;
  await new Promise((resolve) => server.close(resolve));
});

const request = async (path, options = {}) => {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });
  const body = await response.json();
  return { body, response };
};

test("register creates a user account and never accepts a privileged role", async () => {
  const { body, response } = await request("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      name: "Test User",
      email: "test@example.com",
      password: "secret123",
      role: "admin",
    }),
  });

  assert.equal(response.status, 201);
  assert.equal(body.user.role, "user");
  assert.equal(body.user.email, "test@example.com");
  assert.equal(body.user.eventId, null);
  assert.ok(body.user.createdAt);
  assert.equal("password" in body.user, false);
  assert.ok(body.token);

  const storedUser = users.get("test@example.com");
  assert.notEqual(storedUser.password, "secret123");
  assert.equal(await bcrypt.compare("secret123", storedUser.password), true);

  const payload = jwt.verify(body.token, process.env.JWT_SECRET);
  assert.equal(payload.id, body.user.id);
  assert.equal(payload.role, "user");
});

test("register rejects duplicate email addresses", async () => {
  const { body, response } = await request("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      name: "Duplicate User",
      email: "test@example.com",
      password: "secret123",
    }),
  });

  assert.equal(response.status, 409);
  assert.match(body.message, /already exists/i);
});

test("registration validates input before creating a user", async () => {
  const shortPassword = await request("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      name: "Invalid User",
      email: "invalid@example.com",
      password: "123",
    }),
  });
  assert.equal(shortPassword.response.status, 400);

  const invalidEmail = await request("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      name: "Invalid User",
      email: "not-an-email",
      password: "secret123",
    }),
  });
  assert.equal(invalidEmail.response.status, 400);
});

test("login validates credentials and returns a reusable JWT", async () => {
  const { body, response } = await request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: "test@example.com",
      password: "secret123",
    }),
  });

  assert.equal(response.status, 200);
  assert.equal(body.user.name, "Test User");

  const currentUser = await request("/api/auth/me", {
    headers: { Authorization: `Bearer ${body.token}` },
  });

  assert.equal(currentUser.response.status, 200);
  assert.equal(currentUser.body.user.email, "test@example.com");
});

test("profile exposes identity fields and only permits name changes", async () => {
  const user = users.get("test@example.com");
  user.userCode = "YS-000001";
  user.profileImage = {
    url: "https://example.invalid/profile.jpg",
    publicId: "crowdcare/profile-test",
  };
  const token = jwt.sign(
    { id: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
  );
  const headers = { Authorization: `Bearer ${token}` };

  const currentUser = await request("/api/auth/me", { headers });
  assert.equal(currentUser.body.user.userCode, "YS-000001");
  assert.equal(
    currentUser.body.user.profileImage.url,
    "https://example.invalid/profile.jpg",
  );

  const updated = await request("/api/auth/profile", {
    method: "PATCH",
    headers,
    body: JSON.stringify({ name: "Updated Test User" }),
  });
  assert.equal(updated.response.status, 200);
  assert.equal(updated.body.user.name, "Updated Test User");
  assert.equal(updated.body.user.userCode, "YS-000001");
  assert.equal("password" in updated.body.user, false);

  const forbidden = await request("/api/auth/profile", {
    method: "PATCH",
    headers,
    body: JSON.stringify({
      name: "Privileged User",
      email: "changed@example.com",
      userCode: "YS-999999",
      role: "admin",
      isActive: false,
    }),
  });
  assert.equal(forbidden.response.status, 400);
  assert.equal(user.name, "Updated Test User");
  assert.equal(user.email, "test@example.com");
  assert.equal(user.userCode, "YS-000001");
  assert.equal(user.role, "user");
  assert.equal(user.isActive, true);
});

test("login and protected routes reject invalid credentials", async () => {
  const loginResponse = await request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: "test@example.com",
      password: "incorrect",
    }),
  });
  assert.equal(loginResponse.response.status, 401);

  const meResponse = await request("/api/auth/me", {
    headers: { Authorization: "Bearer invalid-token" },
  });
  assert.equal(meResponse.response.status, 401);
});

test("role middleware enforces admin and committee access", () => {
  const response = {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
  };

  assert.throws(
    () => roleMiddleware.requireAdmin({ user: { role: "user" } }, response, () => {}),
    /permission/i,
  );
  assert.equal(response.statusCode, 403);

  let committeeAllowed = false;
  roleMiddleware.requireCommittee(
    { user: { role: "committee" } },
    response,
    () => {
      committeeAllowed = true;
    },
  );
  assert.equal(committeeAllowed, true);

  let adminAllowed = false;
  roleMiddleware.requireCommittee(
    { user: { role: "admin" } },
    response,
    () => {
      adminAllowed = true;
    },
  );
  assert.equal(adminAllowed, true);
});

test("event CRUD is authenticated and restricted to administrators", async () => {
  const user = users.get("test@example.com");
  const userToken = jwt.sign(
    { id: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
  );

  const forbidden = await request("/api/events", {
    method: "POST",
    headers: { Authorization: `Bearer ${userToken}` },
    body: JSON.stringify({
      name: "Community Fair",
      province: "Bagmati",
      district: "Kathmandu",
      venue: "City Hall",
      date: "2026-08-10T04:00:00.000Z",
      capacity: 5000,
      status: "upcoming",
      committeeIds: [],
    }),
  });
  assert.equal(forbidden.response.status, 403);

  const admin = new User({
    _id: new mongoose.Types.ObjectId(),
    name: "Admin User",
    email: "admin@example.com",
    password: "hashed-password",
    role: "admin",
  });
  admin.save = async () => admin;
  users.set(admin.email, admin);
  const adminToken = jwt.sign(
    { id: admin._id.toString(), role: admin.role },
    process.env.JWT_SECRET,
  );

  const created = await request("/api/events", {
    method: "POST",
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      name: "Community Fair",
      province: "Bagmati",
      district: "Kathmandu",
      venue: "City Hall",
      date: "2026-08-10T04:00:00.000Z",
      capacity: 5000,
      status: "upcoming",
      committeeIds: [],
    }),
  });
  assert.equal(created.response.status, 201);
  assert.equal(created.body.event.name, "Community Fair");
  assert.equal(created.body.event.visibility, "public");

  const eventId = created.body.event._id;
  const listed = await request("/api/events", {
    headers: { Authorization: `Bearer ${userToken}` },
  });
  assert.equal(listed.response.status, 200);
  assert.equal(listed.body.events.length, 1);

  const updated = await request(`/api/events/${eventId}`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ status: "active", capacity: 5500 }),
  });
  assert.equal(updated.response.status, 200);
  assert.equal(updated.body.event.status, "active");
  assert.equal(updated.body.event.capacity, 5500);

  const visibilityUpdated = await request(`/api/events/${eventId}`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ visibility: "private" }),
  });
  assert.equal(visibilityUpdated.response.status, 200);
  assert.equal(visibilityUpdated.body.event.visibility, "private");

  const invalidVisibility = await request(`/api/events/${eventId}`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ visibility: "unlisted" }),
  });
  assert.equal(invalidVisibility.response.status, 400);

  const visibilityRestored = await request(`/api/events/${eventId}`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ visibility: "public" }),
  });
  assert.equal(visibilityRestored.response.status, 200);

  const adminCreated = await request("/api/admin/events", {
    method: "POST",
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      name: "Private Admin Event",
      province: "Bagmati",
      district: "Kathmandu",
      venue: "Private Hall",
      startDate: "2026-08-11T04:00:00.000Z",
      capacity: 250,
      visibility: "private",
    }),
  });
  assert.equal(adminCreated.response.status, 201);
  assert.equal(adminCreated.body.event.visibility, "private");

  const adminUpdated = await request(
    `/api/admin/events/${adminCreated.body.event._id}`,
    {
      method: "PATCH",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ visibility: "public" }),
    },
  );
  assert.equal(adminUpdated.response.status, 200);
  assert.equal(adminUpdated.body.event.visibility, "public");
});

test("legacy events without visibility are public in the event model and API", async () => {
  const legacyEvent = Event.hydrate({
    _id: new mongoose.Types.ObjectId(),
    name: "Legacy Visibility Event",
    province: "Bagmati",
    district: "Kathmandu",
    venue: "Old Hall",
    startDate: new Date("2026-08-10T04:00:00.000Z"),
    capacity: 100,
    status: "active",
  });
  events.set(legacyEvent._id.toString(), legacyEvent);
  assert.equal(legacyEvent.visibility, "public");

  const user = users.get("test@example.com");
  const token = jwt.sign(
    { id: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
  );
  const selected = await request("/api/auth/select-event", {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ eventId: legacyEvent._id.toString() }),
  });
  assert.equal(selected.response.status, 200);
  assert.equal(selected.body.event.visibility, "public");
});

test("event selection persists on the user and deletion clears the relation", async () => {
  const user = users.get("test@example.com");
  const event = [...events.values()][0];
  const userToken = jwt.sign(
    { id: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
  );

  const selected = await request("/api/auth/select-event", {
    method: "PUT",
    headers: { Authorization: `Bearer ${userToken}` },
    body: JSON.stringify({ eventId: event._id.toString() }),
  });
  assert.equal(selected.response.status, 200);
  assert.equal(selected.body.user.eventId, event._id.toString());
  assert.equal(selected.body.user.publicEventId, event._id.toString());
  assert.equal(selected.body.user.activeEventId, event._id.toString());
  assert.equal(user.eventId.toString(), event._id.toString());

  const admin = users.get("admin@example.com");
  const adminToken = jwt.sign(
    { id: admin._id.toString(), role: admin.role },
    process.env.JWT_SECRET,
  );
  const deleted = await request(`/api/events/${event._id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(deleted.response.status, 200);
  assert.equal(user.eventId, null);
});

test("switching between held public and private slots is free", async () => {
  const user = users.get("test@example.com");
  const publicEvent = await Event.create({
    name: "Held Public Event",
    status: "active",
  });
  const privateEvent = await Event.create({
    name: "Held Private Event",
    status: "active",
    visibility: "private",
  });
  const publicSelectedAt = new Date(Date.now() - 60 * 60 * 1000);
  const publicNextSwitchAt = new Date(Date.now() + 5 * 60 * 60 * 1000);
  const privateSelectedAt = new Date(Date.now() - 30 * 60 * 1000);
  const privateNextSwitchAt = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  Object.assign(user, {
    publicEventId: publicEvent._id,
    privateEventId: privateEvent._id,
    activeEventId: publicEvent._id,
    eventId: publicEvent._id,
    publicSelectedAt,
    publicNextSwitchAt,
    publicCorrectionUsed: false,
    privateSelectedAt,
    privateNextSwitchAt,
    privateCorrectionUsed: true,
  });
  const token = jwt.sign(
    { id: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
  );

  const privateSwitch = await request("/api/auth/select-event", {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ eventId: privateEvent._id.toString() }),
  });
  assert.equal(privateSwitch.response.status, 200);
  assert.equal(privateSwitch.body.user.eventId, privateEvent._id.toString());
  assert.equal(privateSwitch.body.user.eventSelectedAt, privateSelectedAt.toISOString());
  assert.equal(privateSwitch.body.user.nextEventSwitchAt, privateNextSwitchAt.toISOString());
  assert.equal(privateSwitch.body.user.privateCorrectionUsed, true);

  const publicSwitch = await request("/api/auth/select-event", {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ eventId: publicEvent._id.toString() }),
  });
  assert.equal(publicSwitch.response.status, 200);
  assert.equal(publicSwitch.body.user.eventId, publicEvent._id.toString());
  assert.equal(publicSwitch.body.user.eventSelectedAt, publicSelectedAt.toISOString());
  assert.equal(publicSwitch.body.user.nextEventSwitchAt, publicNextSwitchAt.toISOString());
});

test("private event selection without an existing private slot is blocked", async () => {
  const user = users.get("test@example.com");
  user.publicEventId = null;
  user.privateEventId = null;
  user.activeEventId = null;
  user.eventId = null;
  const event = await Event.create({
    name: "Registration Required Event",
    status: "active",
    visibility: "private",
  });
  const token = jwt.sign(
    { id: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
  );

  const response = await request("/api/auth/select-event", {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ eventId: event._id.toString() }),
  });
  assert.equal(response.response.status, 403);
  assert.match(response.body.message, /private event registration is required/i);
});

test("user event selection starts cooldown, permits one correction, and blocks further switches", async () => {
  const user = users.get("test@example.com");
  user.eventId = null;
  user.publicEventId = null;
  user.privateEventId = null;
  user.activeEventId = null;
  user.eventSelectedAt = null;
  user.nextEventSwitchAt = null;
  user.eventSwitchCorrectionUsed = false;
  user.publicSelectedAt = null;
  user.publicNextSwitchAt = null;
  user.publicCorrectionUsed = false;
  user.privateSelectedAt = null;
  user.privateNextSwitchAt = null;
  user.privateCorrectionUsed = false;
  const userToken = jwt.sign(
    { id: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
  );
  const [firstEvent, correctedEvent, blockedEvent] = await Promise.all(
    ["First Event", "Corrected Event", "Blocked Event"].map((name) =>
      Event.create({ name, status: "active" }),
    ),
  );

  const firstSelection = await request("/api/auth/select-event", {
    method: "PUT",
    headers: { Authorization: `Bearer ${userToken}` },
    body: JSON.stringify({ eventId: firstEvent._id.toString() }),
  });
  assert.equal(firstSelection.response.status, 200);
  assert.equal(firstSelection.body.user.eventId, firstEvent._id.toString());
  assert.equal(firstSelection.body.user.publicEventId, firstEvent._id.toString());
  assert.equal(firstSelection.body.user.activeEventId, firstEvent._id.toString());
  assert.equal(
    firstSelection.body.user.publicSelectedAt,
    firstSelection.body.user.eventSelectedAt,
  );
  assert.equal(
    firstSelection.body.user.publicNextSwitchAt,
    firstSelection.body.user.nextEventSwitchAt,
  );
  assert.equal(firstSelection.body.user.eventSwitchCorrectionUsed, false);
  const initialSelectedAt = new Date(
    firstSelection.body.user.eventSelectedAt,
  ).getTime();
  const initialSwitchAt = new Date(
    firstSelection.body.user.nextEventSwitchAt,
  ).getTime();
  assert.ok(initialSwitchAt - initialSelectedAt >= 6 * 60 * 60 * 1000 - 1000);
  assert.ok(initialSwitchAt - initialSelectedAt <= 6 * 60 * 60 * 1000 + 1000);

  const correction = await request("/api/auth/select-event", {
    method: "PUT",
    headers: { Authorization: `Bearer ${userToken}` },
    body: JSON.stringify({ eventId: correctedEvent._id.toString() }),
  });
  assert.equal(correction.response.status, 200);
  assert.equal(correction.body.user.eventId, correctedEvent._id.toString());
  assert.equal(correction.body.user.eventSwitchCorrectionUsed, true);
  const correctionSelectedAt = new Date(
    correction.body.user.eventSelectedAt,
  ).getTime();
  const correctionSwitchAt = new Date(
    correction.body.user.nextEventSwitchAt,
  ).getTime();
  assert.ok(correctionSelectedAt >= initialSelectedAt);
  assert.ok(
    correctionSwitchAt - correctionSelectedAt >=
      6 * 60 * 60 * 1000 - 1000,
  );
  assert.ok(
    correctionSwitchAt - correctionSelectedAt <=
      6 * 60 * 60 * 1000 + 1000,
  );

  const blocked = await request("/api/auth/select-event", {
    method: "PUT",
    headers: { Authorization: `Bearer ${userToken}` },
    body: JSON.stringify({ eventId: blockedEvent._id.toString() }),
  });
  assert.equal(blocked.response.status, 403);
  assert.equal(blocked.body.slot, "public");
  assert.equal(
    blocked.body.nextEventSwitchAt,
    correction.body.user.nextEventSwitchAt,
  );
  assert.ok(blocked.body.remainingSeconds > 0);

  const continueSelection = await request("/api/auth/select-event", {
    method: "PUT",
    headers: { Authorization: `Bearer ${userToken}` },
    body: JSON.stringify({ eventId: correctedEvent._id.toString() }),
  });
  assert.equal(continueSelection.response.status, 200);
  assert.equal(
    continueSelection.body.user.eventSelectedAt,
    correction.body.user.eventSelectedAt,
  );
  assert.equal(
    continueSelection.body.user.nextEventSwitchAt,
    correction.body.user.nextEventSwitchAt,
  );

  const currentUser = await request("/api/auth/me", {
    headers: { Authorization: `Bearer ${userToken}` },
  });
  assert.equal(currentUser.body.user.eventSwitchCorrectionUsed, true);
  assert.equal(currentUser.body.user.eventSelectedAt, correction.body.user.eventSelectedAt);
  assert.equal(
    currentUser.body.user.nextEventSwitchAt,
    correction.body.user.nextEventSwitchAt,
  );
});

test("users with a legacy event selection can switch once and start cooldown timers", async () => {
  const user = await User.create({
    name: "Legacy User",
    email: "legacy@example.com",
    password: "secret123",
  });
  const [currentEvent, nextEvent] = await Promise.all(
    ["Legacy Event", "New Event"].map((name) =>
      Event.create({ name, status: "active" }),
    ),
  );
  user.eventId = currentEvent._id;
  user.eventSelectedAt = null;
  user.nextEventSwitchAt = null;
  user.eventSwitchCorrectionUsed = false;
  const token = jwt.sign(
    { id: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
  );

  const selected = await request("/api/auth/select-event", {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ eventId: nextEvent._id.toString() }),
  });

  assert.equal(selected.response.status, 200);
  assert.equal(selected.body.user.eventId, nextEvent._id.toString());
  assert.ok(selected.body.user.eventSelectedAt);
  assert.ok(selected.body.user.nextEventSwitchAt);
  assert.equal(selected.body.user.eventSwitchCorrectionUsed, false);
});

test("event correction is unavailable after the five-minute window", async () => {
  const user = users.get("test@example.com");
  const selectedEvent = await Event.create({
    name: "Expired Correction Slot",
    status: "active",
  });
  const replacementEvent = await Event.create({
    name: "Expired Correction Replacement",
    status: "active",
  });
  user.publicEventId = selectedEvent._id;
  user.privateEventId = null;
  user.activeEventId = selectedEvent._id;
  user.eventId = selectedEvent._id;
  user.publicSelectedAt = new Date(Date.now() - 6 * 60 * 1000);
  user.publicNextSwitchAt = new Date(Date.now() + 5 * 60 * 60 * 1000);
  user.publicCorrectionUsed = false;
  const token = jwt.sign(
    { id: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
  );

  const response = await request("/api/auth/select-event", {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ eventId: replacementEvent._id.toString() }),
  });
  assert.equal(response.response.status, 403);
  assert.ok(response.body.remainingSeconds > 0);
  assert.equal(user.publicEventId.toString(), selectedEvent._id.toString());
});

test("reports and SOS submissions prevent the event correction", async () => {
  const user = users.get("test@example.com");
  const currentEvent = await Event.create({
    name: "Activity Event",
    status: "active",
  });
  const targetEvents = await Promise.all(
    ["Missing Activity Target", "Found Activity Target", "SOS Activity Target"].map(
      (name) => Event.create({ name, status: "active" }),
    ),
  );
  user.eventId = currentEvent._id;
  user.publicEventId = currentEvent._id;
  user.privateEventId = null;
  user.activeEventId = currentEvent._id;
  const userToken = jwt.sign(
    { id: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
  );

  const activityTypes = [
    ["missing", "MissingReport"],
    ["found", "FoundReport"],
    ["sos", "SOSRequest"],
  ];
  for (let index = 0; index < activityTypes.length; index += 1) {
    for (const records of Object.values(activityRecords)) records.length = 0;
    user.eventSelectedAt = new Date(Date.now() - 1000);
    user.nextEventSwitchAt = new Date(Date.now() + 6 * 60 * 60 * 1000);
    user.eventSwitchCorrectionUsed = false;
    user.publicSelectedAt = user.eventSelectedAt;
    user.publicNextSwitchAt = user.nextEventSwitchAt;
    user.publicCorrectionUsed = false;
    const [activityType, activityLabel] = activityTypes[index];
    activityRecords[activityType].push({
      userId: user._id,
      eventId: currentEvent._id,
      createdAt: new Date(),
      type: activityLabel,
    });

    const response = await request("/api/auth/select-event", {
      method: "PUT",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ eventId: targetEvents[index]._id.toString() }),
    });

    assert.equal(response.response.status, 403, `${activityLabel} should block correction`);
    assert.equal(response.body.remainingSeconds > 0, true);
    assert.equal(user.eventId.toString(), currentEvent._id.toString());
  }
});

test("admin can reset a user's event lock without clearing the selected event", async () => {
  const user = users.get("test@example.com");
  const admin = users.get("admin@example.com");
  const selectedEvent = await Event.create({
    name: "Locked Event",
    status: "active",
  });
  const nextEvent = await Event.create({
    name: "Next Event",
    status: "active",
  });
  user.eventId = selectedEvent._id;
  user.publicEventId = selectedEvent._id;
  user.privateEventId = null;
  user.activeEventId = selectedEvent._id;
  user.eventSelectedAt = new Date(Date.now() - 60 * 60 * 1000);
  user.nextEventSwitchAt = new Date(Date.now() + 5 * 60 * 60 * 1000);
  user.eventSwitchCorrectionUsed = true;
  user.publicSelectedAt = user.eventSelectedAt;
  user.publicNextSwitchAt = user.nextEventSwitchAt;
  user.publicCorrectionUsed = true;

  const adminToken = jwt.sign(
    { id: admin._id.toString(), role: admin.role },
    process.env.JWT_SECRET,
  );
  const userToken = jwt.sign(
    { id: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
  );
  const originalFind = User.find;
  const originalFindByIdAndUpdate = User.findByIdAndUpdate;

  User.find = () => ({
    select() {
      return this;
    },
    populate() {
      return this;
    },
    sort: async () => [...users.values()],
  });
  User.findByIdAndUpdate = (id, updates) => {
    const updatedUser = [...users.values()].find(
      (candidate) => candidate._id.toString() === id.toString(),
    );
    if (updatedUser) Object.assign(updatedUser, updates.$set);
    return {
      select() {
        return this;
      },
      populate() {
        return this;
      },
      then(resolve, reject) {
        return Promise.resolve(updatedUser).then(resolve, reject);
      },
    };
  };

  try {
    const listed = await request("/api/admin/users", {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const listedUser = listed.body.users.find(
      (listedItem) => listedItem._id === user._id.toString(),
    );
    assert.equal(
      listedUser.nextEventSwitchAt,
      user.nextEventSwitchAt.toISOString(),
    );

    const reset = await request(
      `/api/admin/users/${user._id}/reset-event-lock`,
      {
        method: "PATCH",
        headers: { Authorization: `Bearer ${adminToken}` },
      },
    );
    assert.equal(reset.response.status, 200);
    assert.equal(reset.body.user.eventId, selectedEvent._id.toString());
    assert.equal(reset.body.user.eventSelectedAt, null);
    assert.equal(reset.body.user.nextEventSwitchAt, null);
    assert.equal(reset.body.user.eventSwitchCorrectionUsed, false);

    const switched = await request("/api/auth/select-event", {
      method: "PUT",
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ eventId: nextEvent._id.toString() }),
    });
    assert.equal(switched.response.status, 200);
    assert.equal(switched.body.user.eventId, nextEvent._id.toString());
    assert.equal(switched.body.user.eventSwitchCorrectionUsed, false);
    assert.ok(switched.body.user.eventSelectedAt);
    assert.ok(switched.body.user.nextEventSwitchAt);
  } finally {
    User.find = originalFind;
    User.findByIdAndUpdate = originalFindByIdAndUpdate;
  }
});

test("admin reset clears only the named slot and switches active event if needed", async () => {
  const user = users.get("test@example.com");
  const admin = users.get("admin@example.com");
  const publicEvent = await Event.create({
    name: "Reset Public Event",
    status: "active",
  });
  const privateEvent = await Event.create({
    name: "Reset Private Event",
    status: "active",
    visibility: "private",
  });
  Object.assign(user, {
    publicEventId: publicEvent._id,
    privateEventId: privateEvent._id,
    activeEventId: publicEvent._id,
    eventId: publicEvent._id,
    publicSelectedAt: new Date(Date.now() - 60 * 60 * 1000),
    publicNextSwitchAt: new Date(Date.now() + 5 * 60 * 60 * 1000),
    publicCorrectionUsed: true,
    privateSelectedAt: new Date(Date.now() - 30 * 60 * 1000),
    privateNextSwitchAt: new Date(Date.now() + 5.5 * 60 * 60 * 1000),
    privateCorrectionUsed: false,
  });
  const adminToken = jwt.sign(
    { id: admin._id.toString(), role: admin.role },
    process.env.JWT_SECRET,
  );
  const reset = await request(
    `/api/admin/users/${user._id}/reset-event-lock`,
    {
      method: "PATCH",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ slot: "public" }),
    },
  );

  assert.equal(reset.response.status, 200);
  assert.equal(reset.body.user.publicEventId, null);
  assert.equal(reset.body.user.privateEventId, privateEvent._id.toString());
  assert.equal(reset.body.user.activeEventId, privateEvent._id.toString());
  assert.equal(reset.body.user.eventId, privateEvent._id.toString());
  assert.equal(reset.body.user.publicSelectedAt, null);
  assert.equal(reset.body.user.publicNextSwitchAt, null);
  assert.equal(reset.body.user.publicCorrectionUsed, false);
  assert.ok(reset.body.user.privateSelectedAt);
  assert.ok(reset.body.user.privateNextSwitchAt);
  assert.equal(reset.body.user.privateCorrectionUsed, false);
});

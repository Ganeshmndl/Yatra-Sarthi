import assert from "node:assert/strict";
import { test } from "node:test";
import { guardReportSubmission } from "../utils/reportSubmissionGuard.js";

const isActive = (report) =>
  !["closed", "resolved"].includes(report.status) &&
  report.reviewStatus !== "resolved";

const createModel = (reports) => ({
  countDocuments: async (filter) =>
    reports.filter(
      (report) =>
        isActive(report) &&
        report.eventId === filter.eventId &&
        report.userId === filter.userId,
    ).length,
  find: (filter) => ({
    select: async () =>
      reports.filter(
        (report) =>
          isActive(report) &&
          report.eventId === filter.eventId &&
          filter.name.test(report.name) &&
          Number(report.age) === Number(filter.age) &&
          report.gender === filter.gender,
      ),
  }),
});

const response = () => ({
  statusCode: 200,
  status(statusCode) {
    this.statusCode = statusCode;
    return this;
  },
});

const submission = ({ Model, name = "Mira Shah", age = 12 } = {}) => ({
  Model,
  req: {
    user: {
      _id: "user-1",
      eventId: "event-1",
      role: "user",
    },
  },
  res: response(),
  reportType: "missing",
  nameField: "name",
  ageField: "age",
  name,
  age,
  gender: "female",
});

test("blocks a fourth active report for the same user and event", async () => {
  const Model = createModel(
    Array.from({ length: 3 }, (_, index) => ({
      userId: "user-1",
      eventId: "event-1",
      name: `Person ${index}`,
      age: index + 10,
      gender: "female",
      status: "open",
      reviewStatus: "pending",
    })),
  );
  const args = submission({ Model });

  await assert.rejects(guardReportSubmission(args), /at most 3 active missing reports/);
  assert.equal(args.res.statusCode, 429);
});

test("blocks a normalized active duplicate from the same user", async () => {
  const Model = createModel([
    {
      userId: "user-1",
      eventId: "event-1",
      name: "  Mira   Shah ",
      age: 12,
      gender: "female",
      status: "open",
      reviewStatus: "pending",
    },
  ]);
  const args = submission({ Model, name: "mira shah" });

  await assert.rejects(guardReportSubmission(args), /same person details/);
  assert.equal(args.res.statusCode, 409);
});

test("flags a matching active report from another user", async () => {
  const Model = createModel([
    {
      userId: "user-2",
      eventId: "event-1",
      name: "Mira Shah",
      age: 12,
      gender: "female",
      status: "open",
      reviewStatus: "pending",
    },
  ]);

  assert.equal(await guardReportSubmission(submission({ Model })), true);
});

test("does not count resolved or closed reports as active", async () => {
  const Model = createModel([
    {
      userId: "user-1",
      eventId: "event-1",
      name: "Mira Shah",
      age: 12,
      gender: "female",
      status: "closed",
      reviewStatus: "resolved",
    },
    {
      userId: "user-1",
      eventId: "event-1",
      name: "Another Person",
      age: 30,
      gender: "female",
      status: "open",
      reviewStatus: "resolved",
    },
  ]);

  assert.equal(await guardReportSubmission(submission({ Model })), false);
});

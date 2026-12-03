import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import User, {
  USER_CODE_COUNTER_ID,
  UserCodeCounter,
} from "../models/User.js";

const missingCodeFilter = {
  $or: [
    { userCode: { $exists: false } },
    { userCode: null },
    { userCode: "" },
  ],
};

const readCodeSequence = (userCode) => {
  const match = /^YS-(\d+)$/.exec(userCode || "");
  return match ? Number(match[1]) : 0;
};

const formatUserCode = (sequence) =>
  `YS-${String(sequence).padStart(6, "0")}`;

const backfillUserCodes = async () => {
  await connectDB();

  const [usersMissingCodes, usersWithCodes] = await Promise.all([
    User.find(missingCodeFilter)
      .select("_id")
      .sort({ createdAt: 1, _id: 1 })
      .lean(),
    User.find({ userCode: { $type: "string" } })
      .select("userCode")
      .lean(),
  ]);

  const highestExistingSequence = usersWithCodes.reduce(
    (highest, user) => Math.max(highest, readCodeSequence(user.userCode)),
    0,
  );
  const initializedCounter = await UserCodeCounter.findOneAndUpdate(
    { _id: USER_CODE_COUNTER_ID },
    { $max: { sequence: highestExistingSequence } },
    { new: true, upsert: true, setDefaultsOnInsert: false },
  );

  let assignedCount = 0;
  let highestAssignedSequence = initializedCounter.sequence;
  if (usersMissingCodes.length > 0) {
    const counter = await UserCodeCounter.findOneAndUpdate(
      { _id: USER_CODE_COUNTER_ID },
      { $inc: { sequence: usersMissingCodes.length } },
      { new: true },
    );
    let sequence = counter.sequence - usersMissingCodes.length + 1;
    highestAssignedSequence = counter.sequence;

    for (const user of usersMissingCodes) {
      const result = await User.updateOne(
        { _id: user._id, ...missingCodeFilter },
        { $set: { userCode: formatUserCode(sequence) } },
      );
      if (result.modifiedCount !== 1) {
        throw new Error(`Could not assign a user code to account ${user._id}`);
      }
      assignedCount += 1;
      sequence += 1;
    }
  }

  await User.collection.createIndex(
    { userCode: 1 },
    { unique: true, sparse: true },
  );

  console.log(
    `Backfilled ${assignedCount} user code(s); highest assigned sequence: ${highestAssignedSequence}.`,
  );
};

try {
  await backfillUserCodes();
} catch (error) {
  console.error(`User code backfill failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}

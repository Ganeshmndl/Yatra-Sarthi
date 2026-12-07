import bcrypt from "bcryptjs";
import mongoose from "mongoose";

const USER_CODE_COUNTER_ID = "userCode";
const userCodeCounterSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    sequence: { type: Number, required: true },
  },
  { versionKey: false },
);
const UserCodeCounter =
  mongoose.models.UserCodeCounter ||
  mongoose.model("UserCodeCounter", userCodeCounterSchema);

const profileImageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, required: true },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema({
  userCode: {
    type: String,
    unique: true,
    sparse: true,
    index: true,
  },
  name: {
    type: String,
    required: [true, "Name is required"],
    trim: true,
    maxlength: [80, "Name cannot exceed 80 characters"],
  },
  email: {
    type: String,
    required: [true, "Email is required"],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email address"],
  },
  profileImage: {
    type: profileImageSchema,
    default: undefined,
  },
  password: {
    type: String,
    required: [true, "Password is required"],
    minlength: [6, "Password must be at least 6 characters"],
    maxlength: [72, "Password cannot exceed 72 characters"],
    select: false,
  },
  role: {
    type: String,
    enum: ["user", "committee", "admin", "checkin_staff"],
    default: "user",
  },
  eventId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Event",
    default: null,
  },
  publicEventId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Event",
    default: null,
  },
  privateEventId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Event",
    default: null,
  },
  activeEventId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Event",
    default: null,
  },
  publicSelectedAt: {
    type: Date,
    default: null,
  },
  publicNextSwitchAt: {
    type: Date,
    default: null,
  },
  publicCorrectionUsed: {
    type: Boolean,
    default: false,
  },
  privateSelectedAt: {
    type: Date,
    default: null,
  },
  privateNextSwitchAt: {
    type: Date,
    default: null,
  },
  privateCorrectionUsed: {
    type: Boolean,
    default: false,
  },
  eventSelectedAt: {
    type: Date,
    default: null,
  },
  nextEventSwitchAt: {
    type: Date,
    default: null,
  },
  eventSwitchCorrectionUsed: {
    type: Boolean,
    default: false,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
    immutable: true,
  },
});

userSchema.pre("save", async function assignUserCodeAndHashPassword() {
  if (!this.userCode) {
    const counter = await UserCodeCounter.findOneAndUpdate(
      { _id: USER_CODE_COUNTER_ID },
      { $inc: { sequence: 1 } },
      { new: true, upsert: true },
    );
    this.userCode = `YS-${String(counter.sequence).padStart(6, "0")}`;
  }

  if (this.isModified("password")) {
    this.password = await bcrypt.hash(this.password, 12);
  }
});

userSchema.methods.comparePassword = function comparePassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.set("toJSON", {
  transform(_document, returnedObject) {
    delete returnedObject.password;
    return returnedObject;
  },
});

const User = mongoose.model("User", userSchema);

export { USER_CODE_COUNTER_ID, UserCodeCounter };
export default User;

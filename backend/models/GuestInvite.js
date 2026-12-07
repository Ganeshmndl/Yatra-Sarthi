import mongoose from "mongoose";

const guestInviteSchema = new mongoose.Schema(
  {
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    emailNormalized: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    phone: {
      type: String,
      trim: true,
      default: "",
    },
    phoneNormalized: {
      type: String,
      trim: true,
      default: "",
    },
    status: {
      type: String,
      enum: ["invited", "registered"],
      default: "invited",
    },
    registeredUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    registrationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "EventRegistration",
      default: null,
    },
    source: {
      type: String,
      enum: ["upload", "manual"],
      required: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true },
);

guestInviteSchema.index(
  { eventId: 1, emailNormalized: 1 },
  { unique: true },
);

export default mongoose.model("GuestInvite", guestInviteSchema);

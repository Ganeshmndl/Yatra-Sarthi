import mongoose from "mongoose";

const eventRegistrationSchema = new mongoose.Schema(
  {
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    inviteId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "GuestInvite",
      default: undefined,
    },
    status: {
      type: String,
      enum: ["registered", "checked_in", "cancelled"],
      default: "registered",
    },
    qrTokenHash: {
      type: String,
      required: true,
      select: false,
    },
    registeredAt: {
      type: Date,
      default: Date.now,
    },
    checkedInAt: {
      type: Date,
      default: null,
    },
    checkedInBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true },
);

eventRegistrationSchema.index({ eventId: 1, userId: 1 }, { unique: true });
eventRegistrationSchema.index(
  { eventId: 1, inviteId: 1 },
  {
    unique: true,
    partialFilterExpression: { inviteId: { $exists: true } },
  },
);

export default mongoose.model("EventRegistration", eventRegistrationSchema);

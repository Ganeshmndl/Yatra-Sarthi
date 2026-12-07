import mongoose from "mongoose";
import Event from "../models/Event.js";

const requireAssignedPrivateEvent = async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.eventId)) {
    res.status(400);
    throw new Error("Invalid event ID");
  }

  const event = await Event.findOne({
    _id: req.params.eventId,
    visibility: "private",
    checkInStaffIds: req.user._id,
  });
  if (!event) {
    res.status(403);
    throw new Error("You are not assigned to this private event");
  }

  req.checkInEvent = event;
  next();
};

export { requireAssignedPrivateEvent };

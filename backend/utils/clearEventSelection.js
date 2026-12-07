import User from "../models/User.js";

const clearEventSelection = async (eventId) => {
  const isDeletedEvent = (field) => ({ $eq: [`$${field}`, eventId] });
  const publicEventId = {
    $cond: [isDeletedEvent("publicEventId"), null, "$publicEventId"],
  };
  const privateEventId = {
    $cond: [isDeletedEvent("privateEventId"), null, "$privateEventId"],
  };
  const previousActiveEventId = { $ifNull: ["$activeEventId", "$eventId"] };
  const activeEventDeleted = {
    $eq: [previousActiveEventId, eventId],
  };
  const nextActiveEventId = {
    $cond: [
      activeEventDeleted,
      { $ifNull: [publicEventId, privateEventId] },
      previousActiveEventId,
    ],
  };
  const nextActiveIsPublic = { $ne: [publicEventId, null] };

  await User.updateMany(
    {
      $or: [
        { eventId },
        { activeEventId: eventId },
        { publicEventId: eventId },
        { privateEventId: eventId },
      ],
    },
    [
      {
        $set: {
          publicEventId,
          privateEventId,
          activeEventId: nextActiveEventId,
          eventId: nextActiveEventId,
          publicSelectedAt: {
            $cond: [
              isDeletedEvent("publicEventId"),
              null,
              "$publicSelectedAt",
            ],
          },
          publicNextSwitchAt: {
            $cond: [
              isDeletedEvent("publicEventId"),
              null,
              "$publicNextSwitchAt",
            ],
          },
          publicCorrectionUsed: {
            $cond: [
              isDeletedEvent("publicEventId"),
              false,
              "$publicCorrectionUsed",
            ],
          },
          privateSelectedAt: {
            $cond: [
              isDeletedEvent("privateEventId"),
              null,
              "$privateSelectedAt",
            ],
          },
          privateNextSwitchAt: {
            $cond: [
              isDeletedEvent("privateEventId"),
              null,
              "$privateNextSwitchAt",
            ],
          },
          privateCorrectionUsed: {
            $cond: [
              isDeletedEvent("privateEventId"),
              false,
              "$privateCorrectionUsed",
            ],
          },
          eventSelectedAt: {
            $cond: [
              activeEventDeleted,
              {
                $cond: [
                  nextActiveIsPublic,
                  "$publicSelectedAt",
                  {
                    $cond: [
                      { $ne: [privateEventId, null] },
                      "$privateSelectedAt",
                      null,
                    ],
                  },
                ],
              },
              "$eventSelectedAt",
            ],
          },
          nextEventSwitchAt: {
            $cond: [
              activeEventDeleted,
              {
                $cond: [
                  nextActiveIsPublic,
                  "$publicNextSwitchAt",
                  {
                    $cond: [
                      { $ne: [privateEventId, null] },
                      "$privateNextSwitchAt",
                      null,
                    ],
                  },
                ],
              },
              "$nextEventSwitchAt",
            ],
          },
          eventSwitchCorrectionUsed: {
            $cond: [
              activeEventDeleted,
              {
                $cond: [
                  nextActiveIsPublic,
                  "$publicCorrectionUsed",
                  {
                    $cond: [
                      { $ne: [privateEventId, null] },
                      "$privateCorrectionUsed",
                      false,
                    ],
                  },
                ],
              },
              "$eventSwitchCorrectionUsed",
            ],
          },
        },
      },
    ],
  );
};

export default clearEventSelection;

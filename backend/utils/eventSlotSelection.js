import FoundReport from "../models/FoundReport.js";
import MissingReport from "../models/MissingReport.js";
import SOSRequest from "../models/SOSRequest.js";

const EVENT_SWITCH_COOLDOWN_MS = 6 * 60 * 60 * 1000;
const EVENT_SWITCH_CORRECTION_WINDOW_MS = 5 * 60 * 1000;

const idString = (value) => {
  if (!value) return null;
  return (value._id || value).toString();
};

const getSelectionState = (user) => {
  let publicEventId = user.publicEventId;
  const privateEventId = user.privateEventId;
  const legacyEventId = user.eventId;
  const isLegacySelection =
    !publicEventId && !privateEventId && Boolean(legacyEventId);

  if (isLegacySelection) {
    publicEventId = legacyEventId;
  }

  const activeEventId =
    user.activeEventId || legacyEventId || publicEventId || privateEventId;
  const activeIsPrivate =
    idString(activeEventId) &&
    idString(activeEventId) === idString(privateEventId) &&
    idString(activeEventId) !== idString(publicEventId);

  return {
    publicEventId,
    privateEventId,
    activeEventId,
    activePrefix: activeIsPrivate ? "private" : "public",
    publicSelectedAt:
      user.publicSelectedAt || (isLegacySelection && user.eventSelectedAt) || null,
    publicNextSwitchAt:
      user.publicNextSwitchAt ||
      (isLegacySelection && user.nextEventSwitchAt) ||
      null,
    publicCorrectionUsed:
      user.publicCorrectionUsed ??
      (isLegacySelection ? user.eventSwitchCorrectionUsed : false) ??
      false,
    privateSelectedAt: user.privateSelectedAt || null,
    privateNextSwitchAt: user.privateNextSwitchAt || null,
    privateCorrectionUsed: user.privateCorrectionUsed || false,
  };
};

const migrateLegacySelection = (user, state) => {
  if (!user.publicEventId && !user.privateEventId && user.eventId) {
    user.publicEventId = user.eventId;
    user.publicSelectedAt = user.eventSelectedAt;
    user.publicNextSwitchAt = user.nextEventSwitchAt;
    user.publicCorrectionUsed = user.eventSwitchCorrectionUsed || false;
  }
  if (!user.activeEventId && state.activeEventId) {
    user.activeEventId = state.activeEventId;
  }
};

const syncActiveEvent = (user, eventId, prefix) => {
  user.activeEventId = eventId;
  user.eventId = eventId;
  user.eventSelectedAt =
    prefix === "private" ? user.privateSelectedAt : user.publicSelectedAt;
  user.nextEventSwitchAt =
    prefix === "private" ? user.privateNextSwitchAt : user.publicNextSwitchAt;
  user.eventSwitchCorrectionUsed =
    prefix === "private"
      ? user.privateCorrectionUsed
      : user.publicCorrectionUsed;
};

const evaluateSlotReplacement = async (
  user,
  slot,
  targetEventId,
  now = new Date(),
) => {
  const eventField = `${slot}EventId`;
  const selectedAtField = `${slot}SelectedAt`;
  const nextSwitchAtField = `${slot}NextSwitchAt`;
  const correctionUsedField = `${slot}CorrectionUsed`;
  const currentEventId = user[eventField];

  if (idString(currentEventId) === idString(targetEventId)) {
    return {
      allowed: true,
      sameEvent: true,
      correctionUsed: user[correctionUsedField] || false,
    };
  }

  if (user.role !== "user" || !currentEventId) {
    return { allowed: true, sameEvent: false, correctionUsed: false };
  }

  const nextSwitchAt = user[nextSwitchAtField]
    ? new Date(user[nextSwitchAtField])
    : null;
  if (!nextSwitchAt || now >= nextSwitchAt) {
    return { allowed: true, sameEvent: false, correctionUsed: false };
  }

  const selectedAt = user[selectedAtField]
    ? new Date(user[selectedAtField])
    : null;
  const correctionWindowOpen =
    selectedAt &&
    now >= selectedAt &&
    now - selectedAt <= EVENT_SWITCH_CORRECTION_WINDOW_MS &&
    !user[correctionUsedField];

  let correctionUsed = true;
  if (correctionWindowOpen) {
    const activityQuery = {
      userId: user._id,
      eventId: currentEventId,
      createdAt: { $gt: selectedAt },
    };
    const [missingReport, foundReport, sosRequest] = await Promise.all([
      MissingReport.exists(activityQuery),
      FoundReport.exists(activityQuery),
      SOSRequest.exists(activityQuery),
    ]);
    correctionUsed = Boolean(missingReport || foundReport || sosRequest);
  }

  if (correctionUsed) {
    return {
      allowed: false,
      nextSwitchAt,
      remainingSeconds: Math.max(
        0,
        Math.ceil((nextSwitchAt.getTime() - now.getTime()) / 1000),
      ),
    };
  }

  return { allowed: true, sameEvent: false, correctionUsed: true };
};

export {
  EVENT_SWITCH_COOLDOWN_MS,
  evaluateSlotReplacement,
  getSelectionState,
  idString,
  migrateLegacySelection,
  syncActiveEvent,
};

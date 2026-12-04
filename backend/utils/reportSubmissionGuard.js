const ACTIVE_REPORT_LIMIT = 3;
const inactiveStatuses = ["closed", "resolved"];

const normalizePersonName = (value) =>
  String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const guardReportSubmission = async ({
  Model,
  req,
  res,
  reportType,
  nameField,
  ageField,
  name,
  age,
  gender,
}) => {
  if (req.user.role !== "user") return false;

  const activeFilter = {
    userId: req.user._id,
    eventId: req.user.eventId,
    status: { $nin: inactiveStatuses },
    reviewStatus: { $ne: "resolved" },
  };
  const activeCount = await Model.countDocuments(activeFilter);
  if (activeCount >= ACTIVE_REPORT_LIMIT) {
    res.status(429);
    throw new Error(
      `You can submit at most ${ACTIVE_REPORT_LIMIT} active ${reportType} reports for this event.`,
    );
  }

  const normalizedName = normalizePersonName(name);
  if (!normalizedName) return false;

  const namePattern = new RegExp(
    `^\\s*${normalizedName
      .split(" ")
      .map(escapeRegex)
      .join("\\s+")}\\s*$`,
    "i",
  );
  const duplicateFilter = {
    eventId: req.user.eventId,
    status: { $nin: inactiveStatuses },
    reviewStatus: { $ne: "resolved" },
    [nameField]: namePattern,
    [ageField]: Number(age),
    gender: String(gender || "").trim().toLowerCase(),
  };
  const duplicates = await Model.find(duplicateFilter).select("userId");
  const currentUserId = req.user._id.toString();
  if (duplicates.some((report) => report.userId.toString() === currentUserId)) {
    res.status(409);
    throw new Error(
      `You already have an active ${reportType} report with the same person details for this event.`,
    );
  }

  return duplicates.some(
    (report) => report.userId.toString() !== currentUserId,
  );
};

export { guardReportSubmission };

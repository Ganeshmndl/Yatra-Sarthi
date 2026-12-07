import multer from "multer";
import path from "node:path";
import { cloudinaryStorage } from "../config/cloudinary.js";

const imageUpload = multer({
  storage: cloudinaryStorage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter(_req, file, callback) {
    if (!file.mimetype.startsWith("image/")) {
      callback(new Error("Only image uploads are allowed"));
      return;
    }

    callback(null, true);
  },
});

const csvUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter(_req, file, callback) {
    const extension = path.extname(file.originalname).toLowerCase();
    const csvMimeTypes = [
      "text/csv",
      "application/csv",
      "application/vnd.ms-excel",
    ];
    if (extension !== ".csv" && !csvMimeTypes.includes(file.mimetype)) {
      const error = new Error("Only CSV files are allowed");
      error.code = "INVALID_CSV_FILE";
      callback(error);
      return;
    }

    callback(null, true);
  },
});

const guestListCsvUpload = (req, res, next) => {
  csvUpload.single("file")(req, res, (error) => {
    if (!error) {
      next();
      return;
    }
    if (error.code === "LIMIT_FILE_SIZE") {
      res.status(413).json({ message: "CSV file must be 5 MB or smaller" });
      return;
    }
    if (error.code === "LIMIT_UNEXPECTED_FILE") {
      res.status(400).json({ message: "Upload one CSV file using the file field" });
      return;
    }
    if (error.code === "INVALID_CSV_FILE") {
      res.status(400).json({ message: error.message });
      return;
    }
    next(error);
  });
};

export { guestListCsvUpload, imageUpload };

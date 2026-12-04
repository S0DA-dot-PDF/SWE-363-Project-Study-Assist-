import multer from "multer";
import path from "path";

// Upload limits for study materials sent to the AI
const MAX_FILE_MB = 20;
const MAX_TOTAL_MB = 40;
const MAX_FILES = 5;
const ALLOWED_EXTENSIONS = [".pdf", ".docx"];

const MB = 1024 * 1024;

// Files are kept in memory only (never saved to disk); the AI reads them and they are discarded
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_MB * MB, files: MAX_FILES },
  fileFilter: (req, file, callback) => {
    // Check the extension: the browser's file type is not reliable
    const extension = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(extension)) {
      return callback(new multer.MulterError("LIMIT_UNEXPECTED_FILE", "files"));
    }
    callback(null, true);
  },
}).array("files", MAX_FILES);

const messages = {
  LIMIT_FILE_SIZE: `Each file must be ${MAX_FILE_MB} MB or smaller.`,
  LIMIT_FILE_COUNT: `You can upload at most ${MAX_FILES} files.`,
  LIMIT_UNEXPECTED_FILE: "Only PDF and DOCX files are allowed.",
};

// Receives the files from a multipart/form-data request (field name: "files")
// and puts them on req.files. Sends a 400 with a clear message if they break the limits.
export const uploadMaterials = (req, res, next) => {
  upload(req, res, (error) => {
    if (error instanceof multer.MulterError) {
      return res.status(400).json({
        success: false,
        code: "UPLOAD_INVALID",
        message: messages[error.code] || "The upload could not be processed.",
      });
    }
    if (error) {
      return res.status(400).json({
        success: false,
        code: "UPLOAD_INVALID",
        message: "The upload could not be processed.",
      });
    }

    const files = req.files || [];
    if (files.length === 0) {
      return res.status(400).json({
        success: false,
        code: "FILE_MISSING",
        message: "Upload at least one PDF or DOCX file.",
      });
    }

    const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
    if (totalBytes > MAX_TOTAL_MB * MB) {
      return res.status(400).json({
        success: false,
        code: "UPLOAD_INVALID",
        message: `All files together must be ${MAX_TOTAL_MB} MB or smaller.`,
      });
    }

    next();
  });
};

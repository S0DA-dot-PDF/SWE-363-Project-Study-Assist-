import multer from "multer";
import JSZip from "jszip";
import path from "node:path";

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const PDF_MIME = "application/pdf";

const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const ALLOWED_FORMATS = {
  ".pdf": PDF_MIME,
  ".docx": DOCX_MIME,
};

// Configure Multer
const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
    fields: 1,
    fieldSize: 8192,
    parts: 2,
  },

  fileFilter: (req, file, callback) => {
    const extension = path
      .extname(file.originalname)
      .toLowerCase();

    const expectedMime = ALLOWED_FORMATS[extension];

    if (
      !expectedMime ||
      file.mimetype !== expectedMime
    ) {
      const error = new Error(
        "Only PDF and DOCX files are allowed."
      );

      error.status = 415;

      return callback(error);
    }

    callback(null, true);
  },
});

// Receive one file and handle upload errors
export const uploadMaterialMiddleware = (
  req,
  res,
  next
) => {
  upload.single("file")(req, res, (error) => {
    if (!error) {
      return next();
    }

    if (error.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({
        success: false,
        message: "File cannot exceed 5 MB.",
      });
    }

    return res.status(error.status || 400).json({
      success: false,
      message:
        error.message || "Invalid file upload.",
    });
  });
};

// Validate the actual uploaded file contents
export const validateMaterialFile = async (
  req,
  res,
  next
) => {
  const file = req.file;

  if (!file || !file.buffer || file.size === 0) {
    return res.status(400).json({
      success: false,
      message: "A non-empty file is required.",
    });
  }

  try {
    // Validate PDF signature
    if (file.mimetype === PDF_MIME) {
      const signature = file.buffer
        .subarray(0, 5)
        .toString("ascii");

      if (signature !== "%PDF-") {
        return res.status(415).json({
          success: false,
          message: "The uploaded file is not a valid PDF.",
        });
      }
    }

    // Validate DOCX archive structure
    if (file.mimetype === DOCX_MIME) {
      const zipSignature = Buffer.from(
        "504b0304",
        "hex"
      );

      if (
        !file.buffer
          .subarray(0, 4)
          .equals(zipSignature)
      ) {
        return res.status(415).json({
          success: false,
          message: "The uploaded file is not a valid DOCX.",
        });
      }

      const archive = await JSZip.loadAsync(
        file.buffer,
        {
          checkCRC32: false,
        }
      );

      const requiredEntries = [
        "[Content_Types].xml",
        "_rels/.rels",
        "word/document.xml",
      ];

      const hasRequiredEntries =
        requiredEntries.every(
          (entry) => archive.file(entry) !== null
        );

      if (!hasRequiredEntries) {
        return res.status(415).json({
          success: false,
          message: "Invalid DOCX document structure.",
        });
      }
    }

    next();

  } catch (error) {
    console.error(
      "Material file validation error:",
      error.message
    );

    return res.status(415).json({
      success: false,
      message: "The uploaded document is invalid.",
    });
  }
};
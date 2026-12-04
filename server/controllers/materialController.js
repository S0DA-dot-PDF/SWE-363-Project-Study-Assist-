import Material from "../models/Material.js";

import {
  storeMaterialFile,
  readMaterialFile,
  deleteMaterialFile,
} from "../services/fileStorageService.js";

import {
  getAccessibleLibrary,
  getAccessibleMaterial,
} from "../services/materialAccessService.js";

// Format material metadata for the frontend
const formatMaterial = (material) => ({
  id: material._id,
  libraryId: material.libraryId,
  uploadedBy: material.uploadedBy,
  name: material.name,
  fileName: material.fileName,
  mimeType: material.mimeType,
  fileSize: material.fileSize,
  uploadedAt: material.uploadedAt,
  createdAt: material.createdAt,
  updatedAt: material.updatedAt,
});

// Handle material API errors consistently
const handleMaterialError = (res, error, fallbackMessage) => {
  if (error.status) {
    return res.status(error.status).json({
      success: false,
      message: error.message,
    });
  }

  if (error.name === "ValidationError") {
    const errors = Object.values(error.errors).map(
      (item) => item.message
    );

    return res.status(400).json({
      success: false,
      message: errors.join(" "),
    });
  }

  console.error(fallbackMessage, error.message);

  return res.status(500).json({
    success: false,
    message: fallbackMessage,
  });
};

// Clean up a stored file without hiding the original error
const cleanupFile = async (fileId) => {
  if (!fileId) return;

  try {
    await deleteMaterialFile(fileId);
  } catch (error) {
    console.error(
      "GridFS cleanup failed:",
      String(fileId),
      error.message
    );
  }
};

// Validate and normalize material name
const validateMaterialName = (name) => {
  if (typeof name !== "string" || !name.trim()) {
    const error = new Error("Material name is required.");
    error.status = 400;
    throw error;
  }

  const cleanName = name.trim();

  if (cleanName.split(/\s+/).length > 20) {
    const error = new Error(
      "Material name cannot exceed 20 words."
    );

    error.status = 400;
    throw error;
  }

  return cleanName;
};

// Verify library ownership before processing an upload
export const requireLibraryOwner = async (req, res, next) => {
  try {
    req.library = await getAccessibleLibrary(
      req.params.id,
      req.user._id,
      true
    );

    next();
  } catch (error) {
    return handleMaterialError(
      res,
      error,
      "Failed to verify library ownership."
    );
  }
};

// Verify material ownership before processing a replacement
export const requireMaterialOwner = async (req, res, next) => {
  try {
    req.material = await getAccessibleMaterial(
      req.params.id,
      req.user._id,
      true
    );

    next();
  } catch (error) {
    return handleMaterialError(
      res,
      error,
      "Failed to verify material ownership."
    );
  }
};

// ========================================
// POST /api/libraries/:id/materials
// Upload a material (owner only)
// ========================================
export const uploadMaterial = async (req, res) => {
  let fileId = null;
  let saved = false;

  try {
    const name = validateMaterialName(req.body?.name);

    // Recheck ownership before saving
    const library = await getAccessibleLibrary(
      req.params.id,
      req.user._id,
      true
    );

    const file = req.file;

    // Store actual file in GridFS
    fileId = await storeMaterialFile(
      file.buffer,
      file.originalname,
      file.mimetype
    );

    // Store material metadata in MongoDB
    const material = await Material.create({
      libraryId: library._id,
      uploadedBy: req.user._id,
      name,
      fileName: file.originalname,
      mimeType: file.mimetype,
      fileSize: file.size,
      fileId,
    });

    saved = true;

    return res.status(201).json({
      success: true,
      message: "Material uploaded successfully.",
      material: formatMaterial(material),
    });

  } catch (error) {
    // Remove the uploaded file if metadata creation failed
    if (fileId && !saved) {
      await cleanupFile(fileId);
    }

    return handleMaterialError(
      res,
      error,
      "Failed to upload material."
    );
  }
};

// ========================================
// GET /api/libraries/:id/materials
// Retrieve materials (owner or member)
// ========================================
export const getMaterials = async (req, res) => {
  try {
    const library = await getAccessibleLibrary(
      req.params.id,
      req.user._id
    );

    const materials = await Material.find({
      libraryId: library._id,
    }).sort({
      uploadedAt: -1,
    });

    return res.status(200).json({
      success: true,
      materials: materials.map(formatMaterial),
    });

  } catch (error) {
    return handleMaterialError(
      res,
      error,
      "Failed to retrieve materials."
    );
  }
};

// ========================================
// GET /api/materials/:id/download
// Download a material (owner or member)
// ========================================
export const downloadMaterial = async (req, res) => {
  try {
    const material = await getAccessibleMaterial(
      req.params.id,
      req.user._id
    );

    // Retrieve the actual file from GridFS
    const buffer = await readMaterialFile(
      material.fileId
    );

    // Send the file as an attachment
    res.attachment(material.fileName);

    res.setHeader(
      "Content-Type",
      material.mimeType
    );

    res.setHeader(
      "Content-Length",
      buffer.length
    );

    res.setHeader(
      "X-Content-Type-Options",
      "nosniff"
    );

    res.setHeader(
      "Cache-Control",
      "private, no-store"
    );

    return res.status(200).send(buffer);

  } catch (error) {
    return handleMaterialError(
      res,
      error,
      "Failed to download material."
    );
  }
};

// ========================================
// PATCH /api/materials/:id
// Rename a material (owner only)
// ========================================
export const renameMaterial = async (req, res) => {
  try {
    const material = await getAccessibleMaterial(
      req.params.id,
      req.user._id,
      true
    );

    const body = req.body;

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      Object.keys(body).length !== 1 ||
      !Object.hasOwn(body, "name")
    ) {
      return res.status(400).json({
        success: false,
        message: "Only the material name can be updated.",
      });
    }

    const name = validateMaterialName(body.name);

    const updatedMaterial =
      await Material.findOneAndUpdate(
        {
          _id: material._id,
          libraryId: material.libraryId,
        },
        {
          $set: { name },
        },
        {
          new: true,
          runValidators: true,
        }
      );

    if (!updatedMaterial) {
      return res.status(404).json({
        success: false,
        message: "Material not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Material renamed successfully.",
      material: formatMaterial(updatedMaterial),
    });

  } catch (error) {
    return handleMaterialError(
      res,
      error,
      "Failed to rename material."
    );
  }
};

// ========================================
// PUT /api/materials/:id/file
// Replace a material file (owner only)
// ========================================
export const replaceMaterial = async (req, res) => {
  let newFileId = null;
  let updated = false;

  try {
    const material = await getAccessibleMaterial(
      req.params.id,
      req.user._id,
      true
    );

    const file = req.file;
    const oldFileId = material.fileId;

    // Store the replacement before removing the old file
    newFileId = await storeMaterialFile(
      file.buffer,
      file.originalname,
      file.mimetype
    );

    // Update the existing material document
    const updatedMaterial =
      await Material.findOneAndUpdate(
        {
          _id: material._id,
          libraryId: material.libraryId,
          fileId: oldFileId,
        },
        {
          $set: {
            fileId: newFileId,
            fileName: file.originalname,
            mimeType: file.mimetype,
            fileSize: file.size,
            uploadedAt: new Date(),
          },
        },
        {
          new: true,
          runValidators: true,
        }
      );

    // Prevent concurrent replacements from overwriting each other
    if (!updatedMaterial) {
      await cleanupFile(newFileId);

      return res.status(409).json({
        success: false,
        message:
          "Material information changed. Please refresh and try again.",
      });
    }

    updated = true;

    // Remove the old file after the metadata update succeeds
    await cleanupFile(oldFileId);

    return res.status(200).json({
      success: true,
      message: "Material file replaced successfully.",
      material: formatMaterial(updatedMaterial),
    });

  } catch (error) {
    if (newFileId && !updated) {
      await cleanupFile(newFileId);
    }

    return handleMaterialError(
      res,
      error,
      "Failed to replace material."
    );
  }
};

// ========================================
// DELETE /api/materials/:id
// Delete a material (owner only)
// ========================================
export const deleteMaterial = async (req, res) => {
  try {
    const material = await getAccessibleMaterial(
      req.params.id,
      req.user._id,
      true
    );

    // Remove metadata while checking for concurrent replacement
    const deletedMaterial =
      await Material.findOneAndDelete({
        _id: material._id,
        libraryId: material.libraryId,
        fileId: material.fileId,
      });

    if (!deletedMaterial) {
      return res.status(409).json({
        success: false,
        message:
          "Material information changed. Please refresh and try again.",
      });
    }

    // Remove the associated GridFS file
    await cleanupFile(deletedMaterial.fileId);

    return res.status(200).json({
      success: true,
      message: "Material deleted successfully.",
    });

  } catch (error) {
    return handleMaterialError(
      res,
      error,
      "Failed to delete material."
    );
  }
};
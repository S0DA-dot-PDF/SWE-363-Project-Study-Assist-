import mongoose from "mongoose";
import Library from "../models/Library.js";
import Material from "../models/Material.js";

import {
  readMaterialFile,
} from "./fileStorageService.js";

// Create an error with an HTTP status
const createAccessError = (message, status) => {
  const error = new Error(message);

  error.status = status;

  return error;
};

// Retrieve an accessible library
export const getAccessibleLibrary = async (
  libraryId,
  userId,
  ownerOnly = false
) => {
  if (!mongoose.isObjectIdOrHexString(libraryId)) {
    throw createAccessError(
      "Invalid library ID.",
      400
    );
  }

  const library = await Library.findOne({
    _id: libraryId,
    $or: [
      { ownerId: userId },
      { memberIds: userId },
    ],
  });

  if (!library) {
    throw createAccessError(
      "This library doesn't exist, or you don't have access to it.",
      404
    );
  }

  const isOwner =
    String(library.ownerId) === String(userId);

  if (ownerOnly && !isOwner) {
    throw createAccessError(
      "Only the library owner can perform this action.",
      403
    );
  }

  return library;
};

// Retrieve a material and verify library access
export const getAccessibleMaterial = async (
  materialId,
  userId,
  ownerOnly = false
) => {
  if (!mongoose.isObjectIdOrHexString(materialId)) {
    throw createAccessError(
      "Invalid material ID.",
      400
    );
  }

  const material = await Material.findById(
    materialId
  );

  if (!material) {
    throw createAccessError(
      "Material not found.",
      404
    );
  }

  await getAccessibleLibrary(
    material.libraryId,
    userId,
    ownerOnly
  );

  return material;
};

// Retrieve an authorized material file as a buffer
// Can be reused by Job 3 for AI processing
export const getMaterialFile = async (
  materialId,
  userId
) => {
  const material = await getAccessibleMaterial(
    materialId,
    userId
  );

  const buffer = await readMaterialFile(
    material.fileId
  );

  return {
    buffer,
    fileName: material.fileName,
    mimeType: material.mimeType,
    name: material.name,
    libraryId: material.libraryId,
  };
};
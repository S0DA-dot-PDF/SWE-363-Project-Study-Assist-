import express from "express";

import {
  downloadMaterial,
  renameMaterial,
  replaceMaterial,
  deleteMaterial,
  requireMaterialOwner,
} from "../controllers/materialController.js";

import {
  protect,
  authorizeRoles,
} from "../middleware/authMiddleware.js";

import {
  uploadMaterialMiddleware,
  validateMaterialFile,
} from "../middleware/uploadMiddleware.js";

const router = express.Router();

// Download material (owner or member)
router.get(
  "/:id/download",
  protect,
  authorizeRoles("student", "educator"),
  downloadMaterial
);

// Rename material (owner only)
router.patch(
  "/:id",
  protect,
  authorizeRoles("student", "educator"),
  renameMaterial
);

// Replace material file (owner only)
router.put(
  "/:id/file",
  protect,
  authorizeRoles("student", "educator"),
  requireMaterialOwner,
  uploadMaterialMiddleware,
  validateMaterialFile,
  replaceMaterial
);

// Delete material (owner only)
router.delete(
  "/:id",
  protect,
  authorizeRoles("student", "educator"),
  deleteMaterial
);

export default router;
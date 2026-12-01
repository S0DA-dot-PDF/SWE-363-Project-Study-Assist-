import express from "express";

import {
  getUsers,
  approveEducator,
  rejectEducator,
  changeUserRole,
  suspendUser,
  reactivateUser,
  deleteUser,
} from "../controllers/adminController.js";

import {
  protect,
  authorizeRoles,
} from "../middleware/authMiddleware.js";

const router = express.Router();

// All routes below require an authenticated admin
router.use(protect);
router.use(authorizeRoles("admin"));

// Get, search, and filter users
router.get("/users", getUsers);

// Approve educator request
router.patch(
  "/users/:id/approve-educator",
  approveEducator
);

// Reject educator request
router.patch(
  "/users/:id/reject-educator",
  rejectEducator
);

// Change user role
router.patch(
  "/users/:id/role",
  changeUserRole
);

// Suspend user
router.patch(
  "/users/:id/suspend",
  suspendUser
);

// Reactivate user
router.patch(
  "/users/:id/reactivate",
  reactivateUser
);

// Delete user
router.delete(
  "/users/:id",
  deleteUser
);

export default router;
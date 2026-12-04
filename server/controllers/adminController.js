import User from "../models/User.js";
import { randomUUID } from "node:crypto";
import { createNotification } from "../services/notificationService.js";
import { sendAccountStatusEmail } from "../services/emailService.js";

// Get all users with optional search and filters
export const getUsers = async (req, res) => {
  try {
    const {
      search,
      role,
      accountStatus,
      educatorApprovalStatus,
    } = req.query;

    const filter = {};

    // Search by full name or email
    if (search) {
      filter.$or = [
        {
          fullName: {
            $regex: search,
            $options: "i",
          },
        },
        {
          email: {
            $regex: search,
            $options: "i",
          },
        },
      ];
    }

    // Filter by role
    if (role) {
      filter.role = role;
    }

    // Filter by account status
    if (accountStatus) {
      filter.accountStatus = accountStatus;
    }

    // Filter by educator approval status
    if (educatorApprovalStatus) {
      filter.educatorApprovalStatus =
        educatorApprovalStatus;
    }

    const users = await User.find(filter)
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: users.length,
      users,
    });
  } catch (error) {
    console.error("Get users error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve users.",
    });
  }
};

// Approve an educator request
export const approveEducator = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (user.educatorApprovalStatus !== "pending") {
      return res.status(400).json({
        success: false,
        message:
          "This user does not have a pending educator request.",
      });
    }

    user.role = "educator";
    user.educatorApprovalStatus = "approved";

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Educator request approved.",
      user,
    });
  } catch (error) {
    console.error("Approve educator error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to approve educator request.",
    });
  }
};

// Reject an educator request
export const rejectEducator = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (user.educatorApprovalStatus !== "pending") {
      return res.status(400).json({
        success: false,
        message:
          "This user does not have a pending educator request.",
      });
    }

    user.role = "student";
    user.educatorApprovalStatus = "rejected";

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Educator request rejected.",
      user,
    });
  } catch (error) {
    console.error("Reject educator error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to reject educator request.",
    });
  }
};

// Change a user's role
export const changeUserRole = async (req, res) => {
  try {
    const { role } = req.body;

    const allowedRoles = [
      "student",
      "educator",
      "admin",
    ];

    if (!role || !allowedRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message:
          "Role must be student, educator, or admin.",
      });
    }

    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    // Prevent the admin from changing their own role
    if (
      user._id.toString() === req.user._id.toString()
    ) {
      return res.status(400).json({
        success: false,
        message: "You cannot change your own role.",
      });
    }

    // Protect the last active admin
    if (
      user.role === "admin" &&
      role !== "admin" &&
      user.accountStatus === "active"
    ) {
      const activeAdminCount = await User.countDocuments({
        role: "admin",
        accountStatus: "active",
      });

      if (activeAdminCount <= 1) {
        return res.status(400).json({
          success: false,
          message:
            "The system must have at least one active admin.",
        });
      }
    }
    const previousRole = user.role;
    user.role = role;

    if (role === "educator") {
      user.educatorApprovalStatus = "approved";
    } else if (role === "student") {
      user.educatorApprovalStatus = "not_requested";
    }

    await user.save();
    if (previousRole !== user.role) {
      try {
        await createNotification({
          recipient: user._id,
          type: "role-changed",
          message: `Your Study Assist role changed from ${previousRole} to ${user.role}.`,
          eventKey: `role-changed:${randomUUID()}`,
        });
      } catch (error) {
        console.error("Role saved, but notification could not be created:", error.message);
      }
    }
    return res.status(200).json({
      success: true,
      message: "User role updated successfully.",
      user,
    });
  } catch (error) {
    console.error("Change role error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to update user role.",
    });
  }
};

// Suspend a user
export const suspendUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .select("+refreshToken");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    // Prevent an admin from suspending themselves
    if (
      user._id.toString() === req.user._id.toString()
    ) {
      return res.status(400).json({
        success: false,
        message: "You cannot suspend your own account.",
      });
    }

    // Protect the last active admin
    if (
      user.role === "admin" &&
      user.accountStatus === "active"
    ) {
      const activeAdminCount = await User.countDocuments({
        role: "admin",
        accountStatus: "active",
      });

      if (activeAdminCount <= 1) {
        return res.status(400).json({
          success: false,
          message:
            "The system must have at least one active admin.",
        });
      }
    }
    const previousStatus = user.accountStatus;
    user.accountStatus = "suspended";

    // Revoke the current refresh session
    user.refreshToken = null;

    await user.save();

    if (previousStatus !== user.accountStatus) {
      try {
        await sendAccountStatusEmail(user.email, user.accountStatus);
      } catch (error) {
        console.error("Account status saved, but email could not be sent:", error.message);
      }
    }

    return res.status(200).json({
      success: true,
      message: "User suspended successfully.",
    });
  } catch (error) {
    console.error("Suspend user error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to suspend user.",
    });
  }
};

// Reactivate a suspended user
export const reactivateUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const previousStatus = user.accountStatus;
    user.accountStatus = "active";

    await user.save();

    if (previousStatus !== user.accountStatus) {
      try {
        await sendAccountStatusEmail(user.email, user.accountStatus);
      } catch (error) {
        console.error("Account status saved, but email could not be sent:", error.message);
      }
    }

    return res.status(200).json({
      success: true,
      message: "User reactivated successfully.",
    });
  } catch (error) {
    console.error("Reactivate user error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to reactivate user.",
    });
  }
};

// Delete a user
export const deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    // Prevent an admin from deleting themselves
    if (
      user._id.toString() === req.user._id.toString()
    ) {
      return res.status(400).json({
        success: false,
        message: "You cannot delete your own account.",
      });
    }

    // Protect the last active admin
    if (
      user.role === "admin" &&
      user.accountStatus === "active"
    ) {
      const activeAdminCount = await User.countDocuments({
        role: "admin",
        accountStatus: "active",
      });

      if (activeAdminCount <= 1) {
        return res.status(400).json({
          success: false,
          message:
            "The system must have at least one active admin.",
        });
      }
    }

    await user.deleteOne();

    return res.status(200).json({
      success: true,
      message: "User deleted successfully.",
    });
  } catch (error) {
    console.error("Delete user error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to delete user.",
    });
  }
};
import mongoose from "mongoose";
import Library from "../models/Library.js";
import generateJoinCode from "../utils/generateJoinCode.js";

const MAX_CODE_ATTEMPTS = 5;

// Format library information for the frontend
const formatLibrary = (library, userId) => {
  const isOwner =
    String(library.ownerId) === String(userId);

  const formattedLibrary = {
    id: library._id,
    name: library.name,
    courseCode: library.courseCode,
    description: library.description,
    ownerId: library.ownerId,
    acceptingMembers: library.acceptingMembers,
    isOwner,
    createdAt: library.createdAt,
    updatedAt: library.updatedAt,
  };

  // Only the owner can access joining codes and member IDs
  if (isOwner) {
    formattedLibrary.joinCode = library.joinCode;
    formattedLibrary.memberIds = library.memberIds;
  }

  return formattedLibrary;
};

// ========================================
// POST /api/libraries
// Create a new library
// ========================================
export const createLibrary = async (req, res) => {
  try {
    const { name, courseCode, description = "" } =
      req.body || {};

    // Validate input types
    if (
      typeof name !== "string" ||
      typeof courseCode !== "string" ||
      typeof description !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid library information.",
      });
    }

    const cleanName = name.trim();
    const cleanCourseCode = courseCode.trim().toUpperCase();
    const cleanDescription = description.trim();

    // Check required fields
    if (!cleanName || !cleanCourseCode) {
      return res.status(400).json({
        success: false,
        message: "Library name and course code are required.",
      });
    }

    // Get the authenticated user's ID
    const ownerId = req.user._id;

    // Check for duplicate names among owned libraries
    const existingLibrary = await Library.findOne({
      ownerId,
      name: cleanName,
    }).collation({
      locale: "en",
      strength: 2,
    });

    if (existingLibrary) {
      return res.status(409).json({
        success: false,
        message: "You already have a library with this name.",
      });
    }

    // Generate a joining code and create the library
    for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
      try {
        const library = await Library.create({
          name: cleanName,
          courseCode: cleanCourseCode,
          description: cleanDescription,
          ownerId,
          joinCode: generateJoinCode(),
        });

        return res.status(201).json({
          success: true,
          message: "Library created successfully.",
          library: formatLibrary(library, ownerId),
        });

      } catch (error) {
        if (error.code === 11000) {

          // Retry if the joining code already exists
          if (error.keyPattern?.joinCode) {
            continue;
          }

          // Handle duplicate library names
          if (error.keyPattern?.name) {
            return res.status(409).json({
              success: false,
              message:
                "You already have a library with this name.",
            });
          }
        }

        throw error;
      }
    }

    return res.status(503).json({
      success: false,
      message:
        "Unable to generate a joining code. Please try again.",
    });

  } catch (error) {

    // Handle Mongoose schema validation errors
    if (error.name === "ValidationError") {
      const errors = Object.values(error.errors).map(
        (item) => item.message
      );

      return res.status(400).json({
        success: false,
        message: errors.join(" "),
      });
    }

    console.error("Create library error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to create library.",
    });
  }
};

// ========================================
// GET /api/libraries
// Retrieve owned and joined libraries
// ========================================
export const getLibraries = async (req, res) => {
  try {
    const userId = req.user._id;

    const libraries = await Library.find({
      $or: [
        { ownerId: userId },
        { memberIds: userId },
      ],
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      libraries: libraries.map((library) =>
        formatLibrary(library, userId)
      ),
    });

  } catch (error) {
    console.error("Get libraries error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve libraries.",
    });
  }
};

// ========================================
// GET /api/libraries/:id
// Retrieve a specific accessible library
// ========================================
export const getLibraryById = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;

    // Validate the library ID
    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid library ID.",
      });
    }

    // Only the owner or a joined member can access the library
    const library = await Library.findOne({
      _id: id,
      $or: [
        { ownerId: userId },
        { memberIds: userId },
      ],
    });

    if (!library) {
      return res.status(404).json({
        success: false,
        message:
          "This library doesn't exist, or you don't have access to it.",
      });
    }

    return res.status(200).json({
      success: true,
      library: formatLibrary(library, userId),
    });

  } catch (error) {
    console.error("Get library error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve library.",
    });
  }
};

// ========================================
// PATCH /api/libraries/:id
// Update library information (owner only)
// ========================================
export const updateLibrary = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;

    // Validate the library ID
    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid library ID.",
      });
    }

    // Validate the request body
    const body = req.body;

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid library information.",
      });
    }

    // Only these fields can be updated
    const allowedFields = [
      "name",
      "courseCode",
      "description",
      "acceptingMembers",
    ];

    const requestedFields = Object.keys(body);

    // Reject empty update requests
    if (requestedFields.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Provide at least one field to update.",
      });
    }

    // Reject unsupported fields
    if (
      requestedFields.some(
        (field) => !allowedFields.includes(field)
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Request contains unsupported fields.",
      });
    }

    // Check whether the user can access the library
    const existingLibrary = await Library.findOne({
      _id: id,
      $or: [
        { ownerId: userId },
        { memberIds: userId },
      ],
    });

    if (!existingLibrary) {
      return res.status(404).json({
        success: false,
        message:
          "This library doesn't exist, or you don't have access to it.",
      });
    }

    // Only the owner can update the library
    if (
      String(existingLibrary.ownerId) !== String(userId)
    ) {
      return res.status(403).json({
        success: false,
        message: "Only the library owner can update this library.",
      });
    }

    // Construct the update object explicitly
    const updates = {};

    // Validate and normalize the library name
    if (requestedFields.includes("name")) {
      if (
        typeof body.name !== "string" ||
        !body.name.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: "Library name is required.",
        });
      }

      updates.name = body.name.trim();
    }

    // Validate and normalize the course code
    if (requestedFields.includes("courseCode")) {
      if (
        typeof body.courseCode !== "string" ||
        !body.courseCode.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: "Course code is required.",
        });
      }

      updates.courseCode =
        body.courseCode.trim().toUpperCase();
    }

    // Validate and normalize the description
    if (requestedFields.includes("description")) {
      if (typeof body.description !== "string") {
        return res.status(400).json({
          success: false,
          message: "Description must be a string.",
        });
      }

      updates.description = body.description.trim();
    }

    // Validate the membership availability setting
    if (requestedFields.includes("acceptingMembers")) {
      if (typeof body.acceptingMembers !== "boolean") {
        return res.status(400).json({
          success: false,
          message: "acceptingMembers must be a boolean.",
        });
      }

      updates.acceptingMembers = body.acceptingMembers;
    }

    // Check duplicate names among owned libraries
    // Exclude the library currently being updated
    if (requestedFields.includes("name")) {
      const duplicateLibrary = await Library.findOne({
        _id: { $ne: id },
        ownerId: userId,
        name: updates.name,
      }).collation({
        locale: "en",
        strength: 2,
      });

      if (duplicateLibrary) {
        return res.status(409).json({
          success: false,
          message: "You already have a library with this name.",
        });
      }
    }

    // Update only if the authenticated user is still the owner
    const library = await Library.findOneAndUpdate(
      {
        _id: id,
        ownerId: userId,
      },
      {
        $set: updates,
      },
      {
        new: true,
        runValidators: true,
      }
    );

    // Handle deletion or ownership changes during the request
    if (!library) {
      return res.status(404).json({
        success: false,
        message:
          "This library doesn't exist, or you don't have access to it.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Library updated successfully.",
      library: formatLibrary(library, userId),
    });

  } catch (error) {

    // Handle duplicate names, including concurrent updates
    if (
      error.code === 11000 &&
      error.keyPattern?.name
    ) {
      return res.status(409).json({
        success: false,
        message: "You already have a library with this name.",
      });
    }

    // Handle Mongoose schema validation errors
    if (error.name === "ValidationError") {
      const errors = Object.values(error.errors).map(
        (item) => item.message
      );

      return res.status(400).json({
        success: false,
        message: errors.join(" "),
      });
    }

    console.error("Update library error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to update library.",
    });
  }
};
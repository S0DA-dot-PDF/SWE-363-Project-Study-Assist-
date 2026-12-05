import mongoose from "mongoose";
import Library from "../models/Library.js";
import generateLibraryJoinCode from "../utils/generateLibraryJoinCode.js";
import Material from "../models/Material.js";
import FlashcardSet from "../models/FlashcardSet.js";
import Quiz from "../models/Quiz.js";
import QuizAttempt from "../models/QuizAttempt.js";
import Comment from "../models/Comment.js";
import LiveMatch from "../models/LiveMatch.js";
import ChatSession from "../models/ChatSession.js";
import { deleteMaterialFile } from "../services/fileStorageService.js";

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
          joinCode: generateLibraryJoinCode(),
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

// ========================================
// POST /api/libraries/join
// Join a library using its joining code
// ========================================
export const joinLibrary = async (req, res) => {
  try {
    const { joinCode } = req.body || {};
    const userId = req.user._id;

    // Validate the joining code
    if (typeof joinCode !== "string") {
      return res.status(400).json({
        success: false,
        message: "Joining code is required.",
      });
    }

    const cleanCode = joinCode.trim().toUpperCase();

    if (!/^[A-Z0-9]{8}$/.test(cleanCode)) {
      return res.status(400).json({
        success: false,
        message: "Invalid joining code format.",
      });
    }

    // Atomically add a new member
    const library = await Library.findOneAndUpdate(
      {
        joinCode: cleanCode,
        acceptingMembers: true,
        ownerId: { $ne: userId },
        memberIds: { $ne: userId },
      },
      {
        $addToSet: { memberIds: userId },
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (library) {
      return res.status(200).json({
        success: true,
        message: "Library joined successfully.",
        alreadyMember: false,
        library: formatLibrary(library, userId),
      });
    }

    // Determine why the membership was not added
    const existingLibrary = await Library.findOne({
      joinCode: cleanCode,
    });

    if (!existingLibrary) {
      return res.status(404).json({
        success: false,
        message: "That code isn't valid. Check it and try again.",
      });
    }

    // Owners and existing members already have access
    const isOwner =
      String(existingLibrary.ownerId) === String(userId);

    const isMember = existingLibrary.memberIds.some(
      (memberId) => String(memberId) === String(userId)
    );

    if (isOwner || isMember) {
      return res.status(200).json({
        success: true,
        message: "You already have access to this library.",
        alreadyMember: true,
        library: formatLibrary(existingLibrary, userId),
      });
    }

    // Reject new members when the library is closed
    if (!existingLibrary.acceptingMembers) {
      return res.status(403).json({
        success: false,
        message:
          "This library isn't accepting new members right now.",
      });
    }

    // Handle concurrent changes to the library
    return res.status(409).json({
      success: false,
      message: "Library availability changed. Please try again.",
    });

  } catch (error) {
    console.error("Join library error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to join library.",
    });
  }
};

// ========================================
// POST /api/libraries/:id/regenerate-code
// Regenerate a library joining code
// ========================================
export const regenerateLibraryJoinCode = async (req, res) => {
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

    // Check library access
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

    // Only the owner can regenerate the joining code
    if (
      String(existingLibrary.ownerId) !== String(userId)
    ) {
      return res.status(403).json({
        success: false,
        message:
          "Only the library owner can regenerate the joining code.",
      });
    }

    const currentCode = existingLibrary.joinCode;

    // Generate a different and globally unique code
    for (
      let attempt = 0;
      attempt < MAX_CODE_ATTEMPTS;
      attempt++
    ) {
      const newCode = generateLibraryJoinCode();

      // The new code must differ from the current code
      if (newCode === currentCode) {
        continue;
      }

      try {
        const library = await Library.findOneAndUpdate(
          {
            _id: id,
            ownerId: userId,
            joinCode: currentCode,
          },
          {
            $set: { joinCode: newCode },
          },
          {
            new: true,
            runValidators: true,
          }
        );

        // Another request may have changed the code
        if (!library) {
          return res.status(409).json({
            success: false,
            message:
              "Library information changed. Please refresh and try again.",
          });
        }

        return res.status(200).json({
          success: true,
          message: "Joining code regenerated successfully.",
          library: formatLibrary(library, userId),
        });

      } catch (error) {

        // Retry if the generated code already exists
        if (
          error.code === 11000 &&
          error.keyPattern?.joinCode
        ) {
          continue;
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
    console.error(
      "Regenerate joining code error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Failed to regenerate joining code.",
    });
  }
};

// ========================================
// GET /api/libraries/:id/members
// Retrieve library members (owner only)
// ========================================
export const getLibraryMembers = async (req, res) => {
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

    // Check library access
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

    // Only the owner can view the member list
    if (String(library.ownerId) !== String(userId)) {
      return res.status(403).json({
        success: false,
        message:
          "Only the library owner can view library members.",
      });
    }

    // Retrieve actual user names from MongoDB
    await library.populate("memberIds", "fullName");

    // Return only the information required by the frontend
    const members = library.memberIds
      .filter((member) => member != null)
      .map((member) => ({
        id: member._id,
        name: member.fullName,
      }));

    return res.status(200).json({
      success: true,
      members,
    });

  } catch (error) {
    console.error(
      "Get library members error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve library members.",
    });
  }
};


// ========================================
// DELETE /api/libraries/:id
// Conditional cascading deletion
// ========================================
export const deleteLibrary = async (req, res) => {
  let session;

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

    session = await mongoose.startSession();

    // Create errors with appropriate HTTP status codes
    const createError = (status, message) => {
      const error = new Error(message);
      error.status = status;
      return error;
    };

    // Execute database operations in one transaction
    const fileIds = await session.withTransaction(async () => {
      // Check library access
      const library = await Library.findOne({
        _id: id,
        $or: [
          { ownerId: userId },
          { memberIds: userId },
        ],
      }).session(session);

      if (!library) {
        throw createError(
          404,
          "This library doesn't exist, or you don't have access to it."
        );
      }

      // Only the owner can delete the library
      if (String(library.ownerId) !== String(userId)) {
        throw createError(
          403,
          "Only the library owner can delete this library."
        );
      }

      // Retrieve associated quizzes
      const quizzes = await Quiz.find({
        libraryId: library._id,
      })
        .select("_id")
        .session(session);

      const quizIds = quizzes.map((quiz) => quiz._id);

      // Protect quiz attempts
      const hasAttempts = await QuizAttempt.exists({
        $or: [
          { libraryId: library._id },
          { quizId: { $in: quizIds } },
        ],
      }).session(session);

      // Protect student comments and replies
      const hasComments = await Comment.exists({
        $or: [
          { libraryId: library._id },
          { quizId: { $in: quizIds } },
        ],
      }).session(session);

      if (hasAttempts || hasComments) {
        throw createError(
          409,
          "This library cannot be deleted because it contains quiz attempts or student discussions that must be preserved."
        );
      }

      // Protect associated live matches
      const hasLiveMatches = await LiveMatch.exists({
        quizId: { $in: quizIds },
      }).session(session);

      if (hasLiveMatches) {
        throw createError(
          409,
          "This library cannot be deleted because its quizzes are associated with live matches."
        );
      }

      // Protect AI tutor conversations
      const hasTutorChats = await ChatSession.exists({
        quizId: { $in: quizIds },
      }).session(session);

      if (hasTutorChats) {
        throw createError(
          409,
          "This library cannot be deleted because its quizzes are associated with AI tutor conversations."
        );
      }

      // Collect GridFS file IDs before deleting metadata
      const materials = await Material.find({
        libraryId: library._id,
      })
        .select("fileId")
        .session(session);

      const storedFileIds = materials.map(
        (material) => material.fileId
      );

      // Delete material metadata
      await Material.deleteMany(
        { libraryId: library._id },
        { session }
      );

      // Delete flashcard sets and embedded cards
      await FlashcardSet.deleteMany(
        { libraryId: library._id },
        { session }
      );

      // Delete eligible quizzes and embedded questions
      await Quiz.deleteMany(
        {
          libraryId: library._id,
          _id: { $in: quizIds },
        },
        { session }
      );

      // Delete the library
      const deletedLibrary = await Library.findOneAndDelete(
        {
          _id: library._id,
          ownerId: userId,
        },
        { session }
      );

      if (!deletedLibrary) {
        throw createError(
          409,
          "Library information changed. Please refresh and try again."
        );
      }

      return storedFileIds;
    });

    // The transaction has committed.
    // GridFS cleanup must happen outside the transaction.
    const failedFileIds = [];

    for (const fileId of fileIds) {
      try {
        await deleteMaterialFile(fileId);
      } catch (error) {
        failedFileIds.push(String(fileId));

        console.error(
          "Library GridFS cleanup failed:",
          String(fileId),
          error.message
        );
      }
    }

    // The library was deleted, but some files need cleanup
    if (failedFileIds.length > 0) {
      return res.status(200).json({
        success: true,
        message: "Library deleted successfully.",
        warning:
          "Some stored files could not be removed and require cleanup.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Library deleted successfully.",
    });

  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({
        success: false,
        message: error.message,
      });
    }

    console.error("Delete library error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to delete library. Please try again.",
    });

  } finally {
    if (session) {
      await session.endSession();
    }
  }
};

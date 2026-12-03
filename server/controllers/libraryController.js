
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

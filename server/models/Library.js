import mongoose from "mongoose";

// Count words while ignoring extra whitespace
const countWords = (value) => {
  const trimmed = value.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
};

const librarySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Library name is required."],
      trim: true,
      validate: {
        validator: (value) => countWords(value) <= 20,
        message: "Library name cannot exceed 20 words.",
      },
    },

    courseCode: {
      type: String,
      required: [true, "Course code is required."],
      trim: true,
      uppercase: true,
      maxlength: [10, "Course code cannot exceed 10 characters."],
    },

    description: {
      type: String,
      trim: true,
      default: "",
      validate: {
        validator: (value) => countWords(value) <= 300,
        message: "Description cannot exceed 300 words.",
      },
    },

    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    memberIds: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
      ],
      default: [],
    },

    joinCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      match: [
        /^[A-Z0-9]{8}$/,
        "Joining code must contain 8 alphanumeric characters.",
      ],
    },

    acceptingMembers: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate library names for the same owner,
// regardless of uppercase or lowercase letters.
librarySchema.index(
  { ownerId: 1, name: 1 },
  {
    unique: true,
    collation: {
      locale: "en",
      strength: 2,
    },
  }
);

// Improve queries that retrieve joined libraries
librarySchema.index({ memberIds: 1 });

const Library = mongoose.model("Library", librarySchema);

export default Library;

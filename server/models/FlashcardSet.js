
import mongoose from "mongoose";

// Schema for an individual flashcard
const cardSchema = new mongoose.Schema({
  front: {
    type: String,
    required: [true, "Flashcard question is required."],
    trim: true,
    maxlength: [
      500,
      "Flashcard question cannot exceed 500 characters.",
    ],
  },

  back: {
    type: String,
    required: [true, "Flashcard answer is required."],
    trim: true,
    maxlength: [
      2000,
      "Flashcard answer cannot exceed 2000 characters.",
    ],
  },
});

// Schema for a flashcard set
const flashcardSetSchema = new mongoose.Schema(
  {
    libraryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Library",
      required: true,
    },

    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    title: {
      type: String,
      required: [true, "Flashcard set title is required."],
      trim: true,
      maxlength: [
        80,
        "Flashcard set title cannot exceed 80 characters.",
      ],
    },

    difficulty: {
      type: String,
      required: [true, "Difficulty is required."],
      enum: {
        values: ["easy", "medium", "hard"],
        message: "Invalid flashcard difficulty.",
      },
    },

    sourceFiles: {
      type: [
        {
          type: String,
          trim: true,
        },
      ],
      default: [],
    },

    cards: {
      type: [cardSchema],
      default: [],
      validate: {
        validator: (value) => value.length <= 100,
        message: "A flashcard set cannot exceed 100 cards.",
      },
    },
  },
  {
    timestamps: true,
  }
);

// Improve queries that retrieve flashcards by library
flashcardSetSchema.index({ libraryId: 1 });

const FlashcardSet = mongoose.model(
  "FlashcardSet",
  flashcardSetSchema
);

export default FlashcardSet;

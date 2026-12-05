
import mongoose from "mongoose";
import FlashcardSet from "../models/FlashcardSet.js";
import Library from "../models/Library.js";
import { getAccessibleLibrary } from "./materialAccessService.js";

const MAX_CARDS = 100;
const MAX_TITLE_LENGTH = 80;
const MAX_FRONT_LENGTH = 500;
const MAX_BACK_LENGTH = 2000;

const ALLOWED_DIFFICULTIES = ["easy", "medium", "hard"];

// Create an error with an HTTP status
const createError = (message, status) => {
  const error = new Error(message);
  error.status = status;
  return error;
};

// Validate MongoDB ObjectIds
const validateId = (id, label) => {
  if (!mongoose.isObjectIdOrHexString(id)) {
    throw createError(`Invalid ${label} ID.`, 400);
  }
};

// Validate a required text field
const validateText = (value, label, maxLength) => {
  if (typeof value !== "string" || !value.trim()) {
    throw createError(`${label} is required.`, 400);
  }

  const cleaned = value.trim();

  if (cleaned.length > maxLength) {
    throw createError(
      `${label} cannot exceed ${maxLength} characters.`,
      400
    );
  }

  return cleaned;
};

// Validate an individual flashcard
const validateCard = (card) => {
  if (
    !card ||
    typeof card !== "object" ||
    Array.isArray(card)
  ) {
    throw createError("Invalid flashcard information.", 400);
  }

  return {
    front: validateText(
      card.front,
      "Flashcard question",
      MAX_FRONT_LENGTH
    ),
    back: validateText(
      card.back,
      "Flashcard answer",
      MAX_BACK_LENGTH
    ),
  };
};

// Validate difficulty
const validateDifficulty = (difficulty) => {
  if (!ALLOWED_DIFFICULTIES.includes(difficulty)) {
    throw createError("Invalid flashcard difficulty.", 400);
  }

  return difficulty;
};

// Validate source filenames
const validateSourceFiles = (sourceFiles) => {
  if (
    !Array.isArray(sourceFiles) ||
    sourceFiles.some(
      (file) => typeof file !== "string" || !file.trim()
    )
  ) {
    throw createError("Invalid source filenames.", 400);
  }

  return sourceFiles.map((file) => file.trim());
};

// Format a flashcard set for the frontend
const formatFlashcardSet = (
  set,
  library,
  userId,
  includeCards = false
) => {
  const formattedSet = {
    id: set._id,
    libraryId: set.libraryId,
    ownerId: set.ownerId,
    libraryName: library.name,
    courseCode: library.courseCode,
    title: set.title,
    difficulty: set.difficulty,
    sourceFiles: set.sourceFiles,
    cardCount: set.cards.length,
    isOwner:
      String(set.ownerId) === String(userId) &&
      String(library.ownerId) === String(userId),
    createdAt: set.createdAt,
    updatedAt: set.updatedAt,
  };

  if (includeCards) {
    formattedSet.cards = set.cards.map((card) => ({
      id: card._id,
      front: card.front,
      back: card.back,
    }));
  }

  return formattedSet;
};

// Retrieve a set and verify library access
const getAccessibleFlashcardSet = async (
  setId,
  userId,
  ownerOnly = false
) => {
  validateId(setId, "flashcard set");

  const set = await FlashcardSet.findById(setId);

  if (!set) {
    throw createError("Flashcard set not found.", 404);
  }

  const library = await getAccessibleLibrary(
    set.libraryId,
    userId,
    ownerOnly
  );

  if (
    ownerOnly &&
    String(set.ownerId) !== String(userId)
  ) {
    throw createError(
      "Only the flashcard set owner can perform this action.",
      403
    );
  }

  return { set, library };
};

// ========================================
// Create and save a flashcard set
// Reusable by the AI generation controller
// ========================================
export const createFlashcardSet = async (
  libraryId,
  userId,
  data
) => {
  const library = await getAccessibleLibrary(
    libraryId,
    userId,
    true
  );

  const {
    title,
    difficulty,
    sourceFiles = [],
    cards,
  } = data || {};

  const cleanTitle = validateText(
    title,
    "Flashcard set title",
    MAX_TITLE_LENGTH
  );

  const cleanDifficulty = validateDifficulty(difficulty);

  const cleanSourceFiles = validateSourceFiles(sourceFiles);

  if (!Array.isArray(cards) || cards.length === 0) {
    throw createError(
      "At least one flashcard is required.",
      400
    );
  }

  if (cards.length > MAX_CARDS) {
    throw createError(
      `A flashcard set cannot exceed ${MAX_CARDS} cards.`,
      400
    );
  }

  const cleanCards = cards.map(validateCard);

  const set = await FlashcardSet.create({
    libraryId: library._id,
    ownerId: userId,
    title: cleanTitle,
    difficulty: cleanDifficulty,
    sourceFiles: cleanSourceFiles,
    cards: cleanCards,
  });

  return formatFlashcardSet(set, library, userId, true);
};

// ========================================
// Retrieve flashcard sets in one library
// Owner or joined member
// ========================================
export const getFlashcardSets = async (
  libraryId,
  userId
) => {
  const library = await getAccessibleLibrary(
    libraryId,
    userId
  );

  const sets = await FlashcardSet.find({
    libraryId: library._id,
  }).sort({ createdAt: -1 });

  return sets.map((set) =>
    formatFlashcardSet(set, library, userId)
  );
};

// ========================================
// Retrieve sets from all accessible libraries
// ========================================
export const getFlashcardSetsForUser = async (userId) => {
  const libraries = await Library.find({
    $or: [
      { ownerId: userId },
      { memberIds: userId },
    ],
  }).select("_id name courseCode ownerId");

  const librariesById = new Map(
    libraries.map((library) => [
      String(library._id),
      library,
    ])
  );

  const sets = await FlashcardSet.find({
    libraryId: {
      $in: libraries.map((library) => library._id),
    },
  }).sort({ createdAt: -1 });

  return sets.map((set) =>
    formatFlashcardSet(
      set,
      librariesById.get(String(set.libraryId)),
      userId
    )
  );
};

// ========================================
// Retrieve one flashcard set and its cards
// ========================================
export const getFlashcardSetById = async (
  setId,
  userId
) => {
  const { set, library } =
    await getAccessibleFlashcardSet(setId, userId);

  return formatFlashcardSet(set, library, userId, true);
};

// ========================================
// Update flashcard set metadata
// Owner only
// ========================================
export const updateFlashcardSet = async (
  setId,
  userId,
  data
) => {
  const { library } =
    await getAccessibleFlashcardSet(setId, userId, true);

  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data)
  ) {
    throw createError("Invalid flashcard set information.", 400);
  }

  const allowedFields = ["title", "difficulty"];
  const requestedFields = Object.keys(data);

  if (requestedFields.length === 0) {
    throw createError(
      "Provide at least one field to update.",
      400
    );
  }

  if (
    requestedFields.some(
      (field) => !allowedFields.includes(field)
    )
  ) {
    throw createError(
      "Request contains unsupported fields.",
      400
    );
  }

  const updates = {};

  if (requestedFields.includes("title")) {
    updates.title = validateText(
      data.title,
      "Flashcard set title",
      MAX_TITLE_LENGTH
    );
  }

  if (requestedFields.includes("difficulty")) {
    updates.difficulty = validateDifficulty(
      data.difficulty
    );
  }

  const updatedSet = await FlashcardSet.findOneAndUpdate(
    {
      _id: setId,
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

  if (!updatedSet) {
    throw createError("Flashcard set not found.", 404);
  }

  return formatFlashcardSet(
    updatedSet,
    library,
    userId,
    true
  );
};

// ========================================
// Delete a flashcard set and its cards
// Owner only
// ========================================
export const deleteFlashcardSet = async (
  setId,
  userId
) => {
  await getAccessibleFlashcardSet(setId, userId, true);

  const deletedSet = await FlashcardSet.findOneAndDelete({
    _id: setId,
    ownerId: userId,
  });

  if (!deletedSet) {
    throw createError("Flashcard set not found.", 404);
  }
};

// ========================================
// Add a card to an existing set
// Owner only
// ========================================
export const addFlashcard = async (
  setId,
  userId,
  data
) => {
  const { set, library } =
    await getAccessibleFlashcardSet(setId, userId, true);

  const card = validateCard(data);

  if (set.cards.length >= MAX_CARDS) {
    throw createError(
      `A flashcard set cannot exceed ${MAX_CARDS} cards.`,
      400
    );
  }

  // Enforce the maximum count atomically
  const updatedSet = await FlashcardSet.findOneAndUpdate(
    {
      _id: setId,
      ownerId: userId,
      "cards.99": { $exists: false },
    },
    {
      $push: { cards: card },
    },
    {
      new: true,
      runValidators: true,
    }
  );

  if (!updatedSet) {
    throw createError(
      "Flashcard set changed. Please refresh and try again.",
      409
    );
  }

  return formatFlashcardSet(
    updatedSet,
    library,
    userId,
    true
  );
};

// ========================================
// Edit an individual card
// Owner only
// ========================================
export const updateFlashcard = async (
  setId,
  cardId,
  userId,
  data
) => {
  validateId(cardId, "flashcard");

  const { library } =
    await getAccessibleFlashcardSet(setId, userId, true);

  const card = validateCard(data);

  const updatedSet = await FlashcardSet.findOneAndUpdate(
    {
      _id: setId,
      ownerId: userId,
      "cards._id": cardId,
    },
    {
      $set: {
        "cards.$.front": card.front,
        "cards.$.back": card.back,
      },
    },
    {
      new: true,
      runValidators: true,
    }
  );

  if (!updatedSet) {
    throw createError(
      "Flashcard or flashcard set not found.",
      404
    );
  }

  return formatFlashcardSet(
    updatedSet,
    library,
    userId,
    true
  );
};

// ========================================
// Delete an individual card
// Owner only
// ========================================
export const deleteFlashcard = async (
  setId,
  cardId,
  userId
) => {
  validateId(cardId, "flashcard");

  const { library } =
    await getAccessibleFlashcardSet(setId, userId, true);

  const updatedSet = await FlashcardSet.findOneAndUpdate(
    {
      _id: setId,
      ownerId: userId,
      "cards._id": cardId,
    },
    {
      $pull: {
        cards: { _id: cardId },
      },
    },
    {
      new: true,
      runValidators: true,
    }
  );

  if (!updatedSet) {
    throw createError(
      "Flashcard or flashcard set not found.",
      404
    );
  }

  return formatFlashcardSet(
    updatedSet,
    library,
    userId,
    true
  );
};

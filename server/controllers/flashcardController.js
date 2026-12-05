
import * as flashcardService from "../services/flashcardService.js";

// Handle errors consistently across flashcard APIs
const handleError = (res, error, action) => {
  if (error.status) {
    return res.status(error.status).json({
      success: false,
      message: error.message,
    });
  }

  if (error.name === "ValidationError") {
    const errors = Object.values(error.errors).map(
      (item) => item.message
    );

    return res.status(400).json({
      success: false,
      message: errors.join(" "),
    });
  }

  console.error(`${action} error:`, error.message);

  return res.status(500).json({
    success: false,
    message: `Failed to ${action}.`,
  });
};

// ========================================
// POST /api/libraries/:id/flashcards
// Create a flashcard set
// ========================================
export const createFlashcardSet = async (req, res) => {
  try {
    const flashcardSet =
      await flashcardService.createFlashcardSet(
        req.params.id,
        req.user._id,
        req.body
      );

    return res.status(201).json({
      success: true,
      message: "Flashcard set created successfully.",
      flashcardSet,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "create flashcard set"
    );
  }
};

// ========================================
// GET /api/libraries/:id/flashcards
// Retrieve flashcard sets in a library
// ========================================
export const getFlashcardSets = async (req, res) => {
  try {
    const flashcardSets =
      await flashcardService.getFlashcardSets(
        req.params.id,
        req.user._id
      );

    return res.status(200).json({
      success: true,
      flashcardSets,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "retrieve library flashcard sets"
    );
  }
};

// ========================================
// GET /api/flashcards
// Retrieve sets from all accessible libraries
// ========================================
export const getFlashcardSetsForUser = async (
  req,
  res
) => {
  try {
    const flashcardSets =
      await flashcardService.getFlashcardSetsForUser(
        req.user._id
      );

    return res.status(200).json({
      success: true,
      flashcardSets,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "retrieve flashcard sets"
    );
  }
};

// ========================================
// GET /api/flashcards/:id
// Retrieve one flashcard set
// ========================================
export const getFlashcardSetById = async (req, res) => {
  try {
    const flashcardSet =
      await flashcardService.getFlashcardSetById(
        req.params.id,
        req.user._id
      );

    return res.status(200).json({
      success: true,
      flashcardSet,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "retrieve flashcard set"
    );
  }
};

// ========================================
// PATCH /api/flashcards/:id
// Update flashcard set metadata
// ========================================
export const updateFlashcardSet = async (req, res) => {
  try {
    const flashcardSet =
      await flashcardService.updateFlashcardSet(
        req.params.id,
        req.user._id,
        req.body
      );

    return res.status(200).json({
      success: true,
      message: "Flashcard set updated successfully.",
      flashcardSet,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "update flashcard set"
    );
  }
};

// ========================================
// DELETE /api/flashcards/:id
// Delete an entire flashcard set
// ========================================
export const deleteFlashcardSet = async (req, res) => {
  try {
    await flashcardService.deleteFlashcardSet(
      req.params.id,
      req.user._id
    );

    return res.status(200).json({
      success: true,
      message: "Flashcard set deleted successfully.",
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "delete flashcard set"
    );
  }
};

// ========================================
// POST /api/flashcards/:id/cards
// Add a card
// ========================================
export const addFlashcard = async (req, res) => {
  try {
    const flashcardSet =
      await flashcardService.addFlashcard(
        req.params.id,
        req.user._id,
        req.body
      );

    return res.status(201).json({
      success: true,
      message: "Flashcard added successfully.",
      flashcardSet,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "add flashcard"
    );
  }
};

// ========================================
// PATCH /api/flashcards/:id/cards/:cardId
// Edit a card
// ========================================
export const updateFlashcard = async (req, res) => {
  try {
    const flashcardSet =
      await flashcardService.updateFlashcard(
        req.params.id,
        req.params.cardId,
        req.user._id,
        req.body
      );

    return res.status(200).json({
      success: true,
      message: "Flashcard updated successfully.",
      flashcardSet,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "update flashcard"
    );
  }
};

// ========================================
// DELETE /api/flashcards/:id/cards/:cardId
// Delete a card
// ========================================
export const deleteFlashcard = async (req, res) => {
  try {
    const flashcardSet =
      await flashcardService.deleteFlashcard(
        req.params.id,
        req.params.cardId,
        req.user._id
      );

    return res.status(200).json({
      success: true,
      message: "Flashcard deleted successfully.",
      flashcardSet,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "delete flashcard"
    );
  }
};

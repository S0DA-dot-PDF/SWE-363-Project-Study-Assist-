import mongoose from "mongoose";

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const materialSchema = new mongoose.Schema(
  {
    libraryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Library",
      required: true,
    },

    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    name: {
      type: String,
      required: [true, "Material name is required."],
      trim: true,
      validate: {
        validator: (value) =>
          value.trim().split(/\s+/).length <= 20,
        message: "Material name cannot exceed 20 words.",
      },
    },

    fileName: {
      type: String,
      required: true,
      trim: true,
    },

    mimeType: {
      type: String,
      required: true,
      enum: [
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ],
    },

    fileSize: {
      type: Number,
      required: true,
      min: 1,
      max: MAX_FILE_SIZE,
    },

    fileId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },

    uploadedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Optimize material retrieval by library
materialSchema.index({ libraryId: 1 });

const Material = mongoose.model("Material", materialSchema);

export default Material;
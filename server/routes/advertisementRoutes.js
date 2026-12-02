import mongoose from "mongoose";
import storeAdvertisementMedia from "../utils/storeAdvertisementMedia.js";
import express from "express";
import Advertisement from "../models/Advertisement.js";
import { protect, authorizeRoles } from "../middleware/authMiddleware.js";
import validateAdvertisement from "../utils/validateAdvertisement.js";
import AdvertisementPublication from "../models/AdvertisementPublication.js";

const router = express.Router();

router.get("/", protect, authorizeRoles("admin"), async (req, res) => {
  try {
    const advertisements = await Advertisement.find()
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ success: true, advertisements });
  } catch (error) {
    console.error("Failed to list advertisements:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to load advertisements.",
    });
  }
});
router.post("/", protect, authorizeRoles("admin"), async (req, res) => {
  const validationError = validateAdvertisement(req.body);
  if (validationError) {
    return res.status(400).json({
      success: false,
      message: validationError,
    });
  }

  try {
    const advertisement = await Advertisement.create({
      title: req.body.title.trim(),
      sponsor: req.body.sponsor.trim(),
    });

    return res.status(201).json({ success: true, advertisement });
  } catch (error) {
    console.error("Failed to create advertisement:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to create advertisement.",
    });
  }
});
const pngSignature = Buffer.from("89504e470d0a1a0a", "hex");

router.put(
  "/:id/media",
  protect,
  authorizeRoles("admin"),
  express.raw({ type: "image/png", limit: "5mb" }),
  async (req, res) => {
    const { id } = req.params;

    if (!/^[a-f0-9]{24}$/i.test(id)) {
      return res.status(400).json({ message: "Invalid advertisement ID." });
    }

    if (!req.is("image/png") || !Buffer.isBuffer(req.body) ||
        !req.body.subarray(0, 8).equals(pngSignature)) {
      return res.status(415).json({ message: "Send a PNG image." });
    }

    try {
      const ad = await Advertisement.findById(id).select("mediaId");
      if (!ad) {
        return res.status(404).json({ message: "Advertisement not found." });
      }
      if (ad.mediaId) {
        return res.status(409).json({ message: "This ad already has media." });
      }

      const mediaId = await storeAdvertisementMedia(req.body, `${id}.png`, "image/png");
      const result = await Advertisement.updateOne(
        { _id: id, mediaId: null },
        { $set: { mediaId } }
      );

      if (result.modifiedCount === 0) {
        const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
          bucketName: "advertisementMedia",
        });
        await bucket.delete(mediaId);
        return res.status(409).json({ message: "The advertisement changed. Reload and try again." });
      }

      return res.json({ success: true, mediaId });
    } catch (error) {
      console.error("Advertisement upload failed:", error.message);
      return res.status(500).json({ message: "Unable to save the image." });
    }
  }
);
router.put("/:id/publish", protect, authorizeRoles("admin"), async (req, res) => {
  const { id } = req.params;

  if (!/^[a-f0-9]{24}$/i.test(id)) {
    return res.status(400).json({ message: "Invalid advertisement ID." });
  }

  try {
    const ad = await Advertisement.findById(id).select("mediaId").lean();

    if (!ad) {
      return res.status(404).json({ message: "Advertisement not found." });
    }
    if (!ad.mediaId) {
      return res.status(409).json({ message: "Upload media before publishing." });
    }

    await AdvertisementPublication.updateOne(
      { _id: "current" },
      { $set: { advertisementId: ad._id } },
      { upsert: true, runValidators: true }
    );

    return res.json({ success: true, advertisementId: ad._id });
  } catch (error) {
    console.error("Advertisement publish failed:", error.message);
    return res.status(500).json({ message: "Unable to publish the advertisement." });
  }
});

export default router;
import express from "express";
import mongoose from "mongoose";
import Advertisement from "../models/Advertisement.js";
import AdvertisementPublication from "../models/AdvertisementPublication.js";
import { protect } from "../middleware/authMiddleware.js";
import { pipeline } from "node:stream/promises";

const router = express.Router();

router.get("/active", protect, async (req, res) => {
  try {
    const publication = await AdvertisementPublication.findById("current").lean();
    const ad = publication
      ? await Advertisement.findById(publication.advertisementId).lean()
      : null;

    if (!ad?.mediaId) {
      return res.json({ success: true, advertisement: null });
    }

    const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
      bucketName: "advertisementMedia",
    });
    const file = await bucket.find({ _id: ad.mediaId }).next();

    if (!file) {
      return res.json({ success: true, advertisement: null });
    }

    return res.json({
      success: true,
      advertisement: {
        id: String(ad._id),
        title: ad.title,
        type: file.metadata.mimeType,
        url: `/api/advertisements/${ad._id}/media`,
      },
    });
  } catch (error) {
    console.error("Failed to load active advertisement:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to load the active advertisement.",
    });
  }
});

router.get("/:id/media", protect, async (req, res) => {
  const { id } = req.params;

  if (!/^[a-f0-9]{24}$/i.test(id)) {
    return res.status(400).json({ message: "Invalid advertisement ID." });
  }

  try {
    const publication = await AdvertisementPublication.findById("current").lean();
    const requestedId = id.toLowerCase();

    const isCurrent = String(publication?.advertisementId) === requestedId;
    const isInHistory = (publication?.publishedAdvertisementIds ?? []).some(
      (adId) => String(adId) === requestedId
    );

    if (!isCurrent && !(req.user.role === "admin" && isInHistory)) {
      return res.status(404).json({ message: "Advertisement not found." });
    }

    const ad = await Advertisement.findById(id).select("mediaId").lean();
    if (!ad?.mediaId) {
      return res.status(404).json({ message: "Advertisement media not found." });
    }

    const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
      bucketName: "advertisementMedia",
    });
    const file = await bucket.find({ _id: ad.mediaId }).next();

    const mimeType = file?.metadata?.mimeType;
    if (!["image/png", "image/jpeg"].includes(mimeType)) {
      return res.status(404).json({ message: "Advertisement image not found." });
    }

    res.set({
      "Content-Type": "image/png",
      "Content-Length": String(file.length),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });

    await pipeline(bucket.openDownloadStream(ad.mediaId), res);
  } catch (error) {
    console.error("Failed to serve advertisement media:", error.message);
    if (!res.headersSent && !res.destroyed) {
      return res.status(500).json({ message: "Unable to load advertisement media." });
    }
  }
});

export default router;
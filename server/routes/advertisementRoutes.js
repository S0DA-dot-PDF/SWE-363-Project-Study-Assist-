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
const imageFormats = {
  "image/png": { extension: "png", signature: Buffer.from("89504e470d0a1a0a", "hex") },
  "image/jpeg": { extension: "jpg", signature: Buffer.from("ffd8ff", "hex") },
};
express.raw({ type: Object.keys(imageFormats), limit: "5mb" }),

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

    const mimeType = req.is(Object.keys(imageFormats));
    const format = mimeType ? imageFormats[mimeType] : null;

    if (!format || !Buffer.isBuffer(req.body) ||
        !req.body.subarray(0, format.signature.length).equals(format.signature)) {
      return res.status(415).json({ message: "Send a PNG or JPEG image." });
    }

    try {
      const ad = await Advertisement.findById(id).select("mediaId");
      if (!ad) {
        return res.status(404).json({ message: "Advertisement not found." });
      }
      if (ad.mediaId) {
        return res.status(409).json({ message: "This ad already has media." });
      }

      const mediaId = await storeAdvertisementMedia(
        req.body,
        `${id}.${format.extension}`,
        mimeType
      );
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

    await AdvertisementPublication.collection.updateOne(
      { _id: "current" },
      [
        {
          $set: {
            publishedAdvertisementIds: {
              $setUnion: [
                { $ifNull: ["$publishedAdvertisementIds", []] },
                { $setDifference: [["$advertisementId"], [null]] },
                [ad._id],
              ],
            },
            advertisementId: ad._id,
            createdAt: { $ifNull: ["$createdAt", "$$NOW"] },
            updatedAt: "$$NOW",
          },
        },
      ],
      { upsert: true }
    );

    return res.json({ success: true, advertisementId: ad._id });
  } catch (error) {
    console.error("Advertisement publish failed:", error.message);
    return res.status(500).json({ message: "Unable to publish the advertisement." });
  }
});

router.get("/history", protect, authorizeRoles("admin"), async (req, res) => {
  try {
    const publication = await AdvertisementPublication.findById("current").lean();
    const ids = [
      ...(publication?.publishedAdvertisementIds ?? []),
      ...(publication?.advertisementId ? [publication.advertisementId] : []),
    ];

    const ads = await Advertisement.find({
      _id: { $in: ids },
      mediaId: { $ne: null },
    })
      .select("title sponsor createdAt")
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      success: true,
      advertisements: ads.map((ad) => ({
        id: String(ad._id),
        title: ad.title,
        sponsor: ad.sponsor,
        isActive: String(ad._id) === String(publication?.advertisementId),
      })),
    });
  } catch (error) {
    console.error("Failed to load advertisement history:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to load advertisement history.",
    });
  }
});

router.delete("/active", protect, authorizeRoles("admin"), async (req, res) => {
  await AdvertisementPublication.updateOne(
    { _id: "current" },
    { $set: { advertisementId: null } }
  );

  return res.json({ success: true });
});

router.delete("/:id", protect, authorizeRoles("admin"), async (req, res) => {
  const { id } = req.params;

  if (!/^[a-f0-9]{24}$/i.test(id)) {
    return res.status(400).json({ message: "Invalid advertisement ID." });
  }

  const adId = new mongoose.Types.ObjectId(id);

  const result = await AdvertisementPublication.collection.updateOne(
    {
      _id: "current",
      $or: [{ advertisementId: adId }, { publishedAdvertisementIds: adId }],
    },
    [
      {
        $set: {
          advertisementId: {
            $cond: [{ $eq: ["$advertisementId", adId] }, null, "$advertisementId"],
          },
          publishedAdvertisementIds: {
            $setDifference: [
              { $ifNull: ["$publishedAdvertisementIds", []] },
              [adId],
            ],
          },
          updatedAt: "$$NOW",
        },
      },
    ]
  );

  if (!result.matchedCount) {
    return res.status(404).json({ message: "Advertisement not found in history." });
  }

  return res.json({ success: true });
});

export default router;
import mongoose from "mongoose";

const advertisementPublicationSchema = new mongoose.Schema(
  {
    _id: { type: String, enum: ["current"], default: "current" },
    advertisementId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Advertisement",
      required: true,
    },
  },
  { timestamps: true }
);

export default mongoose.model(
  "AdvertisementPublication",
  advertisementPublicationSchema
);
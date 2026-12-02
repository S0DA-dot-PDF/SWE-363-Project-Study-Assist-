import mongoose from "mongoose";


const AdvertisementSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    sponsor: { type: String, required: true, trim: true },
    isActive: { type: Boolean, default: false },
    mediaId: { type: mongoose.Schema.Types.ObjectId, default: null },
   },
  { timestamps: true }
);
const Advertisement = mongoose.model("Advertisement", AdvertisementSchema);

export default Advertisement;

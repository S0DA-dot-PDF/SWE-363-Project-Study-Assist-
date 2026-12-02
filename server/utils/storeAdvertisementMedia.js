import mongoose from "mongoose";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

export default async function storeAdvertisementMedia(buffer, filename, mimeType) {
  const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
    bucketName: "advertisementMedia",
  });

  const upload = bucket.openUploadStream(filename, {
    metadata: { mimeType },
  });

  await pipeline(Readable.from([buffer]), upload);
  return upload.id;
}
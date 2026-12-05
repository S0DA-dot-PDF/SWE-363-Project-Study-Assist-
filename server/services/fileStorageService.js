import mongoose from "mongoose";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const BUCKET_NAME = "materialFiles";

// Reuse the existing MongoDB connection
const getBucket = () => {
  if (!mongoose.connection.db) {
    throw new Error("Database connection is not available.");
  }

  return new mongoose.mongo.GridFSBucket(
    mongoose.connection.db,
    {
      bucketName: BUCKET_NAME,
    }
  );
};

// Store a material file in GridFS
export const storeMaterialFile = async (
  buffer,
  fileName,
  mimeType
) => {
  const bucket = getBucket();

  const upload = bucket.openUploadStream(fileName, {
    metadata: { mimeType },
  });

  await pipeline(
    Readable.from([buffer]),
    upload
  );

  return upload.id;
};

// Open a download stream for a stored file
export const openMaterialFileStream = (fileId) => {
  const bucket = getBucket();

  return bucket.openDownloadStream(fileId);
};

// Retrieve a stored file as a buffer
export const readMaterialFile = async (fileId) => {
  const stream = openMaterialFileStream(fileId);
  const chunks = [];

  for await (const chunk of stream) {
    chunks.push(chunk);
  }

  return Buffer.concat(chunks);
};

// Delete a stored file from GridFS
export const deleteMaterialFile = async (fileId) => {
  const bucket = getBucket();

  await bucket.delete(fileId);
};
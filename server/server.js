import "dotenv/config";
import fs from "fs";
import path from "path";
import express from "express";
import cors from "cors";
import connectDB from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import libraryRoutes from "./routes/libraryRoutes.js";
import ticketRoutes from "./routes/ticketRoutes.js";
import liveMatchRoutes from "./routes/liveMatchRoutes.js";
import advertisementRoutes from "./routes/advertisementRoutes.js";
import dashboardAdvertisementRoutes from "./routes/dashboardAdvertisementRoutes.js";
import materialRoutes from "./routes/materialRoutes.js";
import flashcardRoutes from "./routes/flashcardRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import quizRoutes from "./routes/quizRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";
import quizAttemptRoutes from "./routes/quizAttemptRoutes.js";
import commentRoutes from "./routes/commentRoutes.js";

const app = express();

const PORT = process.env.PORT || 5001;

// Connect to MongoDB
connectDB();

// Allow requests from the React front-end
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  })
);

// Middleware to read JSON request bodies
app.use(express.json());
app.use("/api/tickets", ticketRoutes);
app.use("/api/live-matches", liveMatchRoutes);
app.use("/api/admin/advertisements", advertisementRoutes);
app.use("/api/advertisements", dashboardAdvertisementRoutes);
app.use("/api/attempts", quizAttemptRoutes);
app.use("/api/quizzes", quizRoutes);
app.use("/api/notifications", notificationRoutes);
// Authentication routes
app.use("/api/auth", authRoutes);

// User routes
app.use("/api/users", userRoutes);

// Admin routes
app.use("/api/admin", adminRoutes);

// Library routes
app.use("/api/libraries", libraryRoutes);

// Material routes
app.use("/api/materials", materialRoutes);

// Flashcard routes
app.use("/api/flashcards", flashcardRoutes);

// Comment and reply routes
app.use("/api/comments", commentRoutes);

// Health check route
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Study Assist API is running",
  });
});

app.use("/api/ai", aiRoutes); 

// Deployed site: after "npm run build", this server also serves the React pages from dist/
const siteFolder = path.resolve("dist");
if (fs.existsSync(siteFolder)) {
  app.use(express.static(siteFolder));
  app.use((req, res, next) => {
    if (req.method !== "GET" || req.path.startsWith("/api")) return next();
    res.sendFile(path.join(siteFolder, "index.html")); // React Router handles the page
  });
}

// Start the server
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const authRoutes = require("../src/routes/auth");

const app = express();

app.use(helmet());
app.use(express.json());

const allowedOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map(origin => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    callback(new Error("Not allowed by CORS"));
  }
}));

app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100
}));

// اختبار حالة API بدون الاتصال بقاعدة البيانات
app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "OK",
    message: "EduExam API is running"
  });
});

// الاتصال بقاعدة البيانات
let cached = global.mongooseConnection;

async function connectDB() {
  if (cached && mongoose.connection.readyState === 1) {
    return cached;
  }

  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is missing");
  }

  cached = mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 5000
  });

  global.mongooseConnection = cached;

  await cached;
  return cached;
}

// التأكد من الاتصال بقاعدة البيانات قبل تنفيذ بقية الطلبات
app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    console.error("Database connection error:", error.message);

    res.status(503).json({
      status: "ERROR",
      message: "Database unavailable"
    });
  }
});

// مسارات تسجيل الدخول والتسجيل
app.use("/api/auth", authRoutes);

module.exports = app;

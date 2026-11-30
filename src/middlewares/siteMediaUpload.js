
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const { randomUUID } = require("crypto");

const SiteModel = require("../models/site");

// ==========================================
// 1. STORAGE CONFIGURATION
// ==========================================

// Docker: /app/uploads
// Local: project-root/uploads
const UPLOAD_ROOT = path.resolve(
  process.env.UPLOAD_ROOT || path.join(process.cwd(), "uploads")
);

const MEDIA_FOLDERS = {
  photo: "photos",
  video: "videos",
  "3d_model": "3d_models",
  "3d_scan": "3d_scans",
  audio: "audio",
  map: "maps",
  document: "documents",
  other: "other"
};

const ALLOWED_CATEGORIES = [
  "site",
  "plan",
  "artifact",
  "satellite",
  "inscription",
  "conservation",
  "excavation",
  "inventory_report",
  "certificate",
  "official_letter",
  "historical_research",
  "other"
];

// Maximum file size in bytes
const FILE_SIZE_LIMITS = {
  photo: 20 * 1024 * 1024,          // 20 MB
  video: 500 * 1024 * 1024,         // 500 MB
  "3d_model": 500 * 1024 * 1024,    // 500 MB
  "3d_scan": 1024 * 1024 * 1024,    // 1 GB
  audio: 100 * 1024 * 1024,         // 100 MB
  map: 500 * 1024 * 1024,           // 500 MB
  document: 50 * 1024 * 1024,       // 50 MB
  other: 100 * 1024 * 1024         // 100 MB
};


// ==========================================
// 2. LOAD SITE BEFORE UPLOAD
// ==========================================

const loadSiteForMedia = async (req, res, next) => {
  try {
    const site = await SiteModel.findById(req.params.id);

    if (!site) {
      return res.status(404).json({
        message: "Historical site not found"
      });
    }

    if (!site.province || !site.site_number) {
      return res.status(400).json({
        message: "Site province or site number is missing"
      });
    }

    req.site = site;

    next();

  } catch (error) {
    next(error);
  }
};


// ==========================================
// 3. VALIDATE MEDIA TYPE AND CATEGORY
// ==========================================

const validateMediaParams = (req, res, next) => {
  const { mediaType, category } = req.params;

  if (!MEDIA_FOLDERS[mediaType]) {
    return res.status(400).json({
      message: "Invalid media type"
    });
  }

  const selectedCategory = category || "other";

  if (!ALLOWED_CATEGORIES.includes(selectedCategory)) {
    return res.status(400).json({
      message: "Invalid media category"
    });
  }

  req.mediaType = mediaType;
  req.mediaCategory = selectedCategory;

  next();
};


// ==========================================
// 4. ALLOWED FILE EXTENSIONS
// ==========================================

const ALLOWED_EXTENSIONS = {
  photo: [".jpg", ".jpeg", ".png", ".tif", ".tiff", ".webp"],
  video: [".mp4", ".mov", ".avi", ".webm", ".mkv"],
  "3d_model": [".glb", ".gltf", ".obj", ".fbx", ".stl", ".dae", ".3ds"],
  "3d_scan": [".ply", ".las", ".laz", ".e57", ".pcd"],
  audio: [".mp3", ".wav", ".ogg", ".m4a", ".flac"],
  map: [".pdf", ".tif", ".tiff", ".kml", ".kmz", ".geojson"],
  document: [".pdf", ".doc", ".docx", ".xls", ".xlsx"],
  other: [".zip", ".rar", ".7z", ".txt"]
};


// ==========================================
// 5. MULTER STORAGE
// ==========================================

const storage = multer.diskStorage({

  destination: async (req, file, cb) => {
    try {
      const site = req.site;

      const safeProvince = String(site.province);
        const safeSiteNumber = String(site.site_number);

        const folderPattern = /^[a-zA-Z0-9_-]+$/;

        if (
        !folderPattern.test(safeProvince) ||
        !folderPattern.test(safeSiteNumber)
        ) {
        return cb(new Error("Invalid province or site number"));
        }

      const mediaFolder = MEDIA_FOLDERS[req.mediaType];

      const categoryFolder =
        req.mediaType === "photo"
          ? req.mediaCategory
          : null;

      const directory = path.resolve(
        UPLOAD_ROOT,
        "heritage",
        "sites",
        safeProvince,
        safeSiteNumber,
        mediaFolder,
        ...(categoryFolder ? [categoryFolder] : [])
      );

      // Ensure the directory stays inside UPLOAD_ROOT
      if (
        directory !== UPLOAD_ROOT &&
        !directory.startsWith(UPLOAD_ROOT + path.sep)
      ) {
        return cb(new Error("Invalid upload directory"));
      }

      await fs.promises.mkdir(directory, {
        recursive: true
      });

      cb(null, directory);

    } catch (error) {
      cb(error);
    }
  },

  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();

    cb(null, `${Date.now()}-${randomUUID()}${extension}`);
  }
});


// ==========================================
// 6. FILE FILTER
// ==========================================

const fileFilter = (req, file, cb) => {
  const allowedExtensions =
    ALLOWED_EXTENSIONS[req.mediaType] || [];

  const extension = path.extname(file.originalname).toLowerCase();

  if (!allowedExtensions.includes(extension)) {
    return cb(
      new Error(`File extension ${extension} is not allowed for ${req.mediaType}`)
    );
  }

  cb(null, true);
};


// ==========================================
// 7. CREATE MULTER UPLOAD
// ==========================================

const createUpload = (req, res, next) => {
  const maxSize =
    FILE_SIZE_LIMITS[req.mediaType];

  const upload = multer({
    storage,
    fileFilter,
    limits: {
      fileSize: maxSize,
      files: 20
    }
  }).array("files", 20);

  upload(req, res, next);
};


// ==========================================
// 8. EXPORT
// ==========================================

module.exports = {
  loadSiteForMedia,
  validateMediaParams,
  createUpload
};

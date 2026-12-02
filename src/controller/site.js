
const SiteModel = require("../models/site.js");
const SiteWorkflowHistory = require("../models/siteWorkflowHistory.js");
const asyncHandler = require("express-async-handler");
const fs = require("fs");
const path = require("path");

const fsPromises = fs.promises;

// Must match UPLOAD_ROOT in siteMediaUpload.js
const UPLOAD_ROOT = path.resolve(
  process.env.UPLOAD_ROOT || path.join(process.cwd(), "uploads")
);
// ==========================================
// NORMALIZE SITE MEDIUM
// Supports both legacy string and new array
// ==========================================

const normalizeSiteMedium = (value) => {
  if (Array.isArray(value)) {
    return [...new Set(
      value
        .filter(item => typeof item === "string")
        .map(item => item.trim())
        .filter(Boolean)
    )];
  }

  if (typeof value === "string" && value.trim()) {
    return [value.trim()];
  }

  return [];
};

// ==========================================
// 1. SAFE FILE PATH HELPER
// ==========================================

const resolveMediaPath = (relativePath) => {
  if (!relativePath || typeof relativePath !== "string") {
    return null;
  }

  // Normalize paths stored with forward slashes
  const normalizedPath = relativePath.replace(/\\/g, "/");

  // Reject absolute paths and directory traversal
  if (
    path.isAbsolute(normalizedPath) ||
    normalizedPath.split("/").includes("..")
  ) {
    return null;
  }

  const fullPath = path.resolve(
    UPLOAD_ROOT,
    ...normalizedPath.split("/")
  );

  if (!fullPath.startsWith(UPLOAD_ROOT + path.sep)) {
    return null;
  }

  return fullPath;
};


// ==========================================
// 2. DELETE PHYSICAL MEDIA FILE
// ==========================================

const removeMediaFile = async (relativePath) => {
  const filePath = resolveMediaPath(relativePath);

  if (!filePath) {
    console.error("Invalid media path:", relativePath);
    return;
  }

  try {
    await fsPromises.unlink(filePath);
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("Media file deletion error:", error);
    }
  }
};


// ==========================================
// 3. CREATE SITE
// ==========================================

const createSite = asyncHandler(async (req, res) => {
  const payload = { ...req.body };

  if (Object.prototype.hasOwnProperty.call(payload, "site_medium")) {
    payload.site_medium = normalizeSiteMedium(payload.site_medium);
  }

  const site = new SiteModel(payload);

  const result = await site.save();

  return res.status(201).json(result);
});


// ==========================================
// 4. GET SITE BY ID
// ==========================================

const getSiteById = asyncHandler(async (req, res) => {
  const site = await SiteModel.findById(req.params.id);

  if (!site) {
    return res.status(404).json({
      message: "Historical site not found"
    });
  }

  return res.json(site);
});


// ==========================================
// 5. GET ALL SITES
// ==========================================

const getSites = asyncHandler(async (req, res) => {
  const { join } = req.query;

  const sites = await SiteModel.find().populate(join);

  return res.json(sites);
});


// ==========================================
// 6. GET ENABLED SITES
// ==========================================

const getEnabledSites = asyncHandler(async (req, res) => {
  const sites = await SiteModel.find({
    is_enable: true
  });

  return res.json(sites);
});


// ==========================================
// 7. UPDATE SITE
// ==========================================

const updateSiteById = asyncHandler(async (req, res) => {
  const payload = { ...req.body };

  if (Object.prototype.hasOwnProperty.call(payload, "site_medium")) {
    payload.site_medium = normalizeSiteMedium(payload.site_medium);
  }

  const result = await SiteModel.findByIdAndUpdate(
    req.params.id,
    { $set: payload },
    {
      new: true,
      runValidators: true
    }
  );

  if (!result) {
    return res.status(404).json({
      message: "Site not found"
    });
  }

  return res.status(200).json({
    message: "Update Successful",
    site: result
  });
});


// ==========================================
// 8. UPLOAD MEDIA
// ==========================================

const uploadMedia = asyncHandler(async (req, res) => {
  const site = req.site;

  if (!req.files || req.files.length === 0) {
    return res.status(400).json({
      message: "No files uploaded"
    });
  }

  const startOrder = site.media.length;

  const newMedia = req.files.map((file, index) => {
    // Store relative path, not absolute server path
    const relativePath = path.relative(
      UPLOAD_ROOT,
      file.path
    ).split(path.sep).join("/");

    return {
      path: relativePath,
      original_filename: file.originalname,
      title: "",
      description: "",
      media_type: req.mediaType,
      category: req.mediaCategory,
      mime_type: file.mimetype,
      file_size: file.size,
      is_cover: false,
      order: startOrder + index,
      uploaded_at: new Date()
    };
  });

  try {
    site.media.push(...newMedia);

    await site.save();

    return res.status(201).json({
      message: "Media uploaded successfully",
      media: newMedia,
      site
    });

  } catch (error) {
    // Remove files if database saving fails
    await Promise.all(
      req.files.map((file) =>
        fsPromises.unlink(file.path).catch(() => {})
      )
    );

    throw error;
  }
});


// ==========================================
// 9. DELETE MEDIA
// ==========================================

const deleteMedia = asyncHandler(async (req, res) => {
  const { id, mediaId } = req.params;

  const site = await SiteModel.findById(id);

  if (!site) {
    return res.status(404).json({
      message: "Historical site not found"
    });
  }

  const media = site.media.id(mediaId);

  if (!media) {
    return res.status(404).json({
      message: "Media not found"
    });
  }

  const mediaPath = media.path;

  // Remove media record from MongoDB
  media.deleteOne();

  await site.save();

  // Delete physical file after database update
  await removeMediaFile(mediaPath);

  return res.json({
    message: "Media deleted successfully",
    site
  });
});


// ==========================================
// 10. SET COVER PHOTOGRAPH
// ==========================================

const setCoverMedia = asyncHandler(async (req, res) => {
  const { id, mediaId } = req.params;

  const site = await SiteModel.findById(id);

  if (!site) {
    return res.status(404).json({
      message: "Historical site not found"
    });
  }

  const selectedMedia = site.media.id(mediaId);

  if (!selectedMedia) {
    return res.status(404).json({
      message: "Media not found"
    });
  }

  // Only photographs can be cover images
  if (selectedMedia.media_type !== "photo") {
    return res.status(400).json({
      message: "Only photographs can be set as cover images"
    });
  }

  // Reset cover status for all photographs
  site.media.forEach((media) => {
    if (media.media_type === "photo") {
      media.is_cover = false;
    }
  });

  // Set selected photograph as cover
  selectedMedia.is_cover = true;

  await site.save();

  return res.json({
    message: "Cover photograph updated successfully",
    media: selectedMedia
  });
});


// ==========================================
// 11. DELETE HISTORICAL SITE
// ==========================================

const deleteSitebyId = asyncHandler(async (req, res) => {
  const site = await SiteModel.findById(req.params.id);

  if (!site) {
    return res.status(404).json({
      message: "Historical site not found"
    });
  }

  // Collect all associated media paths
  const mediaPaths = site.media.map(
    (media) => media.path
  );

  // Delete the site record
  await site.deleteOne();

  // Delete associated physical files
  await Promise.all(
    mediaPaths.map((mediaPath) =>
      removeMediaFile(mediaPath)
    )
  );

  return res.json({
    message: "Historical site and associated media deleted successfully"
  });
});
// ==========================================
// 12. START SITE REVIEW
// ==========================================

const startSiteReview = asyncHandler(async (req, res) => {
  const user = req.user;
  const site = req.site;

  // Only reviewers and administrators can start a review
  if (!["reviewer", "administrator"].includes(user.role)) {
    return res.status(403).json({
      message: "Only reviewers and administrators can start a review"
    });
  }

  if (!site) {
    return res.status(404).json({
      message: "Historical site not found"
    });
  }

  // The record must have been submitted
  if (site.workflow?.status !== "submitted") {
    return res.status(400).json({
      message: "Only submitted records can enter the review process",
      current_status: site.workflow?.status || "legacy"
    });
  }

  const now = new Date();

  // Atomic update: only one request can change submitted to under_review
  const updatedSite = await SiteModel.findOneAndUpdate(
    {
      _id: site._id,
      "workflow.status": "submitted"
    },
    {
      $set: {
        "workflow.status": "under_review",
        "workflow.reviewed_by": user._id,
        "workflow.reviewed_at": now
      }
    },
    {
      new: true,
      runValidators: true
    }
  );

  if (!updatedSite) {
    return res.status(409).json({
      message: "This record has already been taken for review or its status has changed"
    });
  }

  // Record the action in workflow history
  await SiteWorkflowHistory.create({
    site: updatedSite._id,
    site_number: updatedSite.site_number || "",
    province: updatedSite.province || "",
    action: "review_started",
    performed_by: user._id,
    performed_by_role: user.role,
    from_status: "submitted",
    to_status: "under_review",
    reason: "Review started"
  });

  return res.status(200).json({
    message: "Review started successfully",
    site: updatedSite
  });
});

// ==========================================
// 12. EXPORT FUNCTIONS
// ==========================================

module.exports = {
  createSite,
  getSiteById,
  getSites,
  getEnabledSites,
  deleteSitebyId,
  updateSiteById,
  uploadMedia,
  deleteMedia,
  setCoverMedia,
  startSiteReview
};

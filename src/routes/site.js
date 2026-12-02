
const express = require("express");
const passport = require("passport");

const {
  createSite,
  getSiteById,
  getSites,
  deleteSitebyId,
  updateSiteById,
  uploadMedia,
  deleteMedia,
  setCoverMedia,
  getEnabledSites,
  startSiteReview
} = require("../controller/site.js");

const {
  loadSiteForMedia,
  validateMediaParams,
  createUpload
} = require("../middlewares/siteMediaUpload");

const siteRouter = express.Router();
const { authorizeSite } = require("../middlewares/siteWorkflow");

// ==========================================
// 1. SITE CRUD ROUTES
// ==========================================

siteRouter.post(
  "/",
  passport.authenticate("jwt", { session: false }),
  createSite
);

siteRouter.get(
  "/enabled",
  getEnabledSites
);

siteRouter.get(
  "/",
  getSites
);

siteRouter.get(
  "/:id",
  getSiteById
);

siteRouter.put(
  "/:id",
  passport.authenticate("jwt", { session: false }),
  updateSiteById
);

siteRouter.delete(
  "/:id",
  passport.authenticate("jwt", { session: false }),
  deleteSitebyId
);

// Start review of a submitted historical site
siteRouter.post(
  "/:id/start-review",
  passport.authenticate("jwt", { session: false }),
  authorizeSite("view"),
  startSiteReview
);
// ==========================================
// 2. MEDIA UPLOAD
// ==========================================

// Example:
// POST /:id/media/photo/site
// POST /:id/media/video/site
// POST /:id/media/3d_model/site
// POST /:id/media/document/certificate

// Upload with a specified category
siteRouter.post(
  "/:id/media/:mediaType/:category",
  passport.authenticate("jwt", { session: false }),
  validateMediaParams,
  loadSiteForMedia,
  createUpload,
  uploadMedia
);

// Upload without a category (defaults to "other")
siteRouter.post(
  "/:id/media/:mediaType",
  passport.authenticate("jwt", { session: false }),
  validateMediaParams,
  loadSiteForMedia,
  createUpload,
  uploadMedia
);


// ==========================================
// 3. MEDIA MANAGEMENT
// ==========================================

// Delete a media item
siteRouter.delete(
  "/:id/media/:mediaId",
  passport.authenticate("jwt", { session: false }),
  deleteMedia
);


// Set cover photograph
siteRouter.put(
  "/:id/media/:mediaId/cover",
  passport.authenticate("jwt", { session: false }),
  setCoverMedia
);

module.exports = siteRouter;

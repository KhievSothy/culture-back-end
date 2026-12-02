
const mongoose = require("mongoose");
const SiteModel = require("../models/site");
const ProvinceModel = require("../models/province");

// Compare MongoDB ObjectIds safely
const sameId = (a, b) => {
  if (!a || !b) return false;
  return String(a) === String(b);
};

// Get the official province code assigned to the logged-in user
const getUserProvinceCode = async (user) => {
  if (!user.provinceId) {
    return null;
  }

  const province = await ProvinceModel.findById(user.provinceId)
    .select("code isActive");

  if (!province || !province.isActive) {
    return null;
  }

  return province.code;
};

// Load a site and check the user's authorization
const authorizeSite = (action = "view") => {
  return async (req, res, next) => {
    try {
      const user = req.user;

      if (!user) {
        return res.status(401).json({
          message: "Authentication required"
        });
      }

      const allowedRoles = [
        "registrar",
        "reviewer",
        "administrator",
        "management"
      ];

      if (!allowedRoles.includes(user.role)) {
        return res.status(403).json({
          message: "Your role is not authorized"
        });
      }

      // Deletion is restricted to administrators
      if (action === "delete" && user.role !== "administrator") {
        return res.status(403).json({
          message: "Only administrators can delete historical sites"
        });
      }

      // Use an already loaded site when available
      let site = req.site;

      if (!site) {
        const siteId = req.params.id;

        if (!mongoose.Types.ObjectId.isValid(siteId)) {
          return res.status(400).json({
            message: "Invalid historical site ID"
          });
        }

        site = await SiteModel.findById(siteId);
      }

      if (!site) {
        return res.status(404).json({
          message: "Historical site not found"
        });
      }

      req.site = site;

      // Administrator has central control
      if (user.role === "administrator") {
        return next();
      }

      // Management can view records but cannot modify them
      if (user.role === "management") {
        if (action === "view") {
          return next();
        }

        return res.status(403).json({
          message: "Management accounts have read-only access"
        });
      }

      // Registrar and reviewer must belong to the site's province
      const provinceCode = await getUserProvinceCode(user);

      if (!provinceCode) {
        return res.status(403).json({
          message: "Your account has no active assigned province"
        });
      }

      if (
        !site.province ||
        String(site.province).toUpperCase() !==
          String(provinceCode).toUpperCase()
      ) {
        return res.status(403).json({
          message: "You are not authorized to access this province's records"
        });
      }

      // Province-level read access
      if (action === "view") {
        return next();
      }

      // Existing records without a workflow status are read-only
      const status = site.workflow?.status || "legacy";

      if (status === "legacy" || status === "archived") {
        return res.status(403).json({
          message: "This record is not available for editing"
        });
      }

      // Registrar permissions
      if (user.role === "registrar") {
        const canEditNormal =
          ["draft", "changes_requested"].includes(status);

        const canEditAdminReturned =
          status === "admin_returned" &&
          sameId(site.workflow?.assigned_registrar, user._id);

        if (action === "edit" || action === "media") {
          if (canEditNormal || canEditAdminReturned) {
            return next();
          }
        }
      }

      // Reviewer permissions
      if (user.role === "reviewer") {
        const canEditUnderReview = status === "under_review";

        const canEditAdminReturned =
          status === "admin_returned" &&
          sameId(site.workflow?.assigned_reviewer, user._id);

        if (action === "edit" || action === "media") {
          if (canEditUnderReview || canEditAdminReturned) {
            return next();
          }
        }
      }

      return res.status(403).json({
        message: "You are not authorized to perform this action in the current workflow status"
      });

    } catch (error) {
      next(error);
    }
  };
};

module.exports = {
  authorizeSite
};

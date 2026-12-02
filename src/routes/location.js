
const express = require("express");
const locationRouter = express.Router();

const {
  getLocations,
  getLocationById,
  importLocations,
  updateLocationStatus,
} = require("../controller/location");

const { requireRole } = require("../middlewares");

// Read locations: JWT authentication is applied in index.js.
locationRouter.get("/", getLocations);
locationRouter.get("/:id", getLocationById);

// Administrator-only management endpoints.
locationRouter.post(
  "/import",
  requireRole("administrator"),
  importLocations
);

locationRouter.patch(
  "/:id/status",
  requireRole("administrator"),
  updateLocationStatus
);

module.exports = locationRouter;

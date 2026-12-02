
const express = require("express");
const referenceDataRouter = express.Router();

const {
  getReferenceData,
  getReferenceDataById,
  createReferenceData,
  updateReferenceData,
  updateReferenceDataStatus,
} = require("../controller/referenceData");

const { requireRole } = require("../middlewares");

// All authenticated users can read reference data.
referenceDataRouter.get("/", getReferenceData);
referenceDataRouter.get("/:id", getReferenceDataById);

// Only administrators can manage reference data.
referenceDataRouter.post("/", requireRole("administrator"), createReferenceData);
referenceDataRouter.patch("/:id", requireRole("administrator"), updateReferenceData);
referenceDataRouter.patch(
  "/:id/status",
  requireRole("administrator"),
  updateReferenceDataStatus
);

module.exports = referenceDataRouter;

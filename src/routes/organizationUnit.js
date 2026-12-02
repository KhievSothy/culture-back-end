const express = require("express");
const organizationUnitRouter = express.Router();

const {
  getOrganizationUnits,
  getOrganizationUnitById,
  createOrganizationUnit,
  updateOrganizationUnit,
  updateOrganizationUnitStatus,
} = require("../controller/organizationUnit");

const { requireRole } = require("../middlewares");

organizationUnitRouter.use(requireRole("administrator"));

organizationUnitRouter.get("/", getOrganizationUnits);
organizationUnitRouter.get("/:id", getOrganizationUnitById);
organizationUnitRouter.post("/", createOrganizationUnit);
organizationUnitRouter.patch("/:id", updateOrganizationUnit);
organizationUnitRouter.patch("/:id/status", updateOrganizationUnitStatus);

module.exports = organizationUnitRouter;

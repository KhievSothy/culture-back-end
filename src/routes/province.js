
const express = require("express");
const provinceRouter = express.Router();

const {
  getProvinces,
  getProvinceById,
  createProvince,
  updateProvince,
  updateProvinceStatus,
} = require("../controller/province");

const { requireRole } = require("../middlewares");

// All province management endpoints require Administrator.
// JWT authentication will be applied when mounted in index.js.
provinceRouter.use(requireRole("administrator"));

provinceRouter.get("/", getProvinces);
provinceRouter.get("/:id", getProvinceById);
provinceRouter.post("/", createProvince);
provinceRouter.patch("/:id", updateProvince);
provinceRouter.patch("/:id/status", updateProvinceStatus);

module.exports = provinceRouter;

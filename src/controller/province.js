
const asyncHandler = require("express-async-handler");
const mongoose = require("mongoose");
const ProvinceModel = require("../models/province");
const UserModel = require("../models/user");
const SystemGuard = require("../models/systemGuard");

// List provinces
const getProvinces = asyncHandler(async (req, res) => {
  const { includeInactive } = req.query;

  const filter = {};

  if (includeInactive !== "true") {
    filter.isActive = true;
  }

  const provinces = await ProvinceModel.find(filter)
    .sort({ code: 1 })
    .lean();

  return res.json(provinces);
});

// Get province by ID
const getProvinceById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: "Invalid province ID" });
  }

  const province = await ProvinceModel.findById(id).lean();

  if (!province) {
    return res.status(404).json({ message: "Province not found" });
  }

  return res.json(province);
});

// Create province
const createProvince = asyncHandler(async (req, res) => {
  const { code, name_km, name_en } = req.body;

  if (
    typeof code !== "string" ||
    typeof name_km !== "string" ||
    typeof name_en !== "string" ||
    !code.trim() ||
    !name_km.trim() ||
    !name_en.trim()
  ) {
    return res.status(400).json({
      message: "code, name_km and name_en are required",
    });
  }

  try {
    const province = await ProvinceModel.create({
      code: code.trim().toUpperCase(),
      name_km: name_km.trim(),
      name_en: name_en.trim(),
    });

    return res.status(201).json({
      message: "Province created successfully",
      province,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Province code already exists",
      });
    }
    throw error;
  }
});

// Update province details

const updateProvince = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { code, name_km, name_en } = req.body;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: "Invalid province ID" });
  }

  const updates = {};

  if (code !== undefined) {
    if (typeof code !== "string" || !code.trim()) {
      return res.status(400).json({ message: "Invalid province code" });
    }
    updates.code = code.trim().toUpperCase();
  }

  if (name_km !== undefined) {
    if (typeof name_km !== "string" || !name_km.trim()) {
      return res.status(400).json({ message: "Invalid Khmer name" });
    }
    updates.name_km = name_km.trim();
  }

  if (name_en !== undefined) {
    if (typeof name_en !== "string" || !name_en.trim()) {
      return res.status(400).json({ message: "Invalid English name" });
    }
    updates.name_en = name_en.trim();
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ message: "No valid fields provided" });
  }

  const session = await mongoose.startSession();

  try {
    let updatedProvince;

    await session.withTransaction(async () => {
      const guard = await SystemGuard.findOneAndUpdate(
        { _id: "province_assignment_guard" },
        {
          $inc: { version: 1 },
          $set: { updatedAt: new Date() },
        },
        { new: true, session }
      );

      if (!guard) {
        const error = new Error("Province assignment guard is not initialized");
        error.code = "PROVINCE_GUARD_NOT_INITIALIZED";
        throw error;
      }

      updatedProvince = await ProvinceModel.findByIdAndUpdate(
        id,
        { $set: updates },
        { new: true, runValidators: true, session }
      );

      if (!updatedProvince) {
        const error = new Error("Province not found");
        error.code = "PROVINCE_NOT_FOUND";
        throw error;
      }
    });

    return res.json({
      message: "Province updated successfully",
      province: updatedProvince,
    });
  } catch (error) {
    if (error.code === "PROVINCE_NOT_FOUND") {
      return res.status(404).json({ message: error.message });
    }

    if (error.code === 11000) {
      return res.status(409).json({
        message: "Province code already exists",
      });
    }

    if (error.code === "PROVINCE_GUARD_NOT_INITIALIZED") {
      return res.status(500).json({
        message: "Province assignment guard is not initialized",
      });
    }

    throw error;
  } finally {
    await session.endSession();
  }
});


// Activate or deactivate province

const updateProvinceStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { isActive } = req.body;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: "Invalid province ID" });
  }

  if (typeof isActive !== "boolean") {
    return res.status(400).json({
      message: "isActive must be true or false",
    });
  }

  const session = await mongoose.startSession();

  try {
    let updatedProvince;

    await session.withTransaction(async () => {
      const guard = await SystemGuard.findOneAndUpdate(
        { _id: "province_assignment_guard" },
        {
          $inc: { version: 1 },
          $set: { updatedAt: new Date() },
        },
        {
          new: true,
          session,
        }
      );

      if (!guard) {
        const error = new Error("Province assignment guard is not initialized");
        error.code = "PROVINCE_GUARD_NOT_INITIALIZED";
        throw error;
      }

      const province = await ProvinceModel.findById(id).session(session);

      if (!province) {
        const error = new Error("Province not found");
        error.code = "PROVINCE_NOT_FOUND";
        throw error;
      }

      if (!isActive) {
        const assignedUsers = await UserModel.countDocuments({
          provinceId: province._id,
        }).session(session);

        if (assignedUsers > 0) {
          const error = new Error("Province is assigned to users");
          error.code = "PROVINCE_HAS_USERS";
          error.assignedUsers = assignedUsers;
          throw error;
        }
      }

      province.isActive = isActive;
      await province.save({ session });

      updatedProvince = province;
    });

    return res.json({
      message: `Province ${isActive ? "activated" : "deactivated"} successfully`,
      province: updatedProvince,
    });
  } catch (error) {
    if (error.code === "PROVINCE_NOT_FOUND") {
      return res.status(404).json({ message: error.message });
    }

    if (error.code === "PROVINCE_HAS_USERS") {
      return res.status(409).json({
        message: error.message,
        assignedUsers: error.assignedUsers,
      });
    }

    if (error.code === "PROVINCE_GUARD_NOT_INITIALIZED") {
      return res.status(500).json({
        message: "Province assignment guard is not initialized",
      });
    }

    throw error;
  } finally {
    await session.endSession();
  }
});

module.exports = {
  getProvinces,
  getProvinceById,
  createProvince,
  updateProvince,
  updateProvinceStatus,
};

const asyncHandler = require("express-async-handler");
const mongoose = require("mongoose");

const OrganizationUnitModel = require("../models/organizationUnit");
const UserModel = require("../models/user");

// List and search organizational units
const getOrganizationUnits = asyncHandler(async (req, res) => {
  const {
    includeInactive,
    unitType,
    parentUnit,
    search,
  } = req.query;

  const filter = {};

  if (includeInactive !== "true") {
    filter.isActive = true;
  }

  if (unitType) {
    filter.unitType = unitType.toLowerCase();
  }

  if (parentUnit !== undefined) {
    if (parentUnit === "null") {
      filter.parentUnit = null;
    } else {
      if (!mongoose.isValidObjectId(parentUnit)) {
        return res.status(400).json({
          message: "Invalid parentUnit ID",
        });
      }

      filter.parentUnit = parentUnit;
    }
  }

  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");

    filter.$or = [
      { code: regex },
      { name_en: regex },
      { name_km: regex },
      { unitType: regex },
    ];
  }

  const units = await OrganizationUnitModel.find(filter)
    .populate("parentUnit", "code name_en unitType")
    .sort({ sortOrder: 1, name_en: 1 })
    .lean();

  return res.json({
    data: units,
    total: units.length,
  });
});

// Get one organizational unit
const getOrganizationUnitById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({
      message: "Invalid organization unit ID",
    });
  }

  const unit = await OrganizationUnitModel.findById(id)
    .populate("parentUnit", "code name_en unitType")
    .lean();

  if (!unit) {
    return res.status(404).json({
      message: "Organization unit not found",
    });
  }

  return res.json({ unit });
});

// Create organizational unit
const createOrganizationUnit = asyncHandler(async (req, res) => {
  const {
    code,
    name_en,
    name_km,
    unitType,
    parentUnit,
    description,
    sortOrder,
  } = req.body;

  if (
    typeof code !== "string" ||
    typeof name_en !== "string" ||
    typeof unitType !== "string" ||
    !code.trim() ||
    !name_en.trim() ||
    !unitType.trim()
  ) {
    return res.status(400).json({
      message: "code, name_en and unitType are required",
    });
  }

  if (
    name_km !== undefined &&
    typeof name_km !== "string"
  ) {
    return res.status(400).json({
      message: "name_km must be a string",
    });
  }

  if (
    parentUnit !== undefined &&
    parentUnit !== null &&
    !mongoose.isValidObjectId(parentUnit)
  ) {
    return res.status(400).json({
      message: "Invalid parentUnit ID",
    });
  }

  if (
    sortOrder !== undefined &&
    (!Number.isInteger(sortOrder) || sortOrder < 0)
  ) {
    return res.status(400).json({
      message: "sortOrder must be a non-negative integer",
    });
  }

  if (parentUnit) {
    const parent = await OrganizationUnitModel.findOne({
      _id: parentUnit,
      isActive: true,
    });

    if (!parent) {
      return res.status(400).json({
        message: "Parent organizational unit does not exist or is inactive",
      });
    }
  }

  try {
    const unit = await OrganizationUnitModel.create({
      code: code.trim().toUpperCase(),
      name_en: name_en.trim(),
      name_km: name_km ? name_km.trim() : "",
      unitType: unitType.trim().toLowerCase(),
      parentUnit: parentUnit || null,
      description:
        typeof description === "string" ? description.trim() : "",
      sortOrder: sortOrder === undefined ? 0 : sortOrder,
      createdBy: req.user._id,
    });

    return res.status(201).json({
      message: "Organization unit created successfully",
      unit,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Organization unit code already exists",
      });
    }

    throw error;
  }
});

// Update organizational unit
const updateOrganizationUnit = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({
      message: "Invalid organization unit ID",
    });
  }

  const allowedFields = [
    "code",
    "name_en",
    "name_km",
    "unitType",
    "parentUnit",
    "description",
    "sortOrder",
  ];

  const updates = {};

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({
      message: "No valid fields provided",
    });
  }

  if (updates.code !== undefined) {
    if (typeof updates.code !== "string" || !updates.code.trim()) {
      return res.status(400).json({ message: "Invalid unit code" });
    }
    updates.code = updates.code.trim().toUpperCase();
  }

  if (updates.name_en !== undefined) {
    if (typeof updates.name_en !== "string" || !updates.name_en.trim()) {
      return res.status(400).json({ message: "Invalid English name" });
    }
    updates.name_en = updates.name_en.trim();
  }

  if (updates.name_km !== undefined) {
    if (typeof updates.name_km !== "string") {
      return res.status(400).json({ message: "Invalid Khmer name" });
    }
    updates.name_km = updates.name_km.trim();
  }

  if (updates.unitType !== undefined) {
    if (typeof updates.unitType !== "string" || !updates.unitType.trim()) {
      return res.status(400).json({ message: "Invalid unit type" });
    }
    updates.unitType = updates.unitType.trim().toLowerCase();
  }

  if (updates.description !== undefined) {
    if (typeof updates.description !== "string") {
      return res.status(400).json({ message: "Invalid description" });
    }
    updates.description = updates.description.trim();
  }

  if (updates.sortOrder !== undefined) {
    if (!Number.isInteger(updates.sortOrder) || updates.sortOrder < 0) {
      return res.status(400).json({ message: "Invalid sortOrder" });
    }
  }

  const currentUnit = await OrganizationUnitModel.findById(id);

  if (!currentUnit) {
    return res.status(404).json({
      message: "Organization unit not found",
    });
  }

  if (updates.parentUnit !== undefined) {
    const newParentId = updates.parentUnit;

    if (newParentId !== null && !mongoose.isValidObjectId(newParentId)) {
      return res.status(400).json({
        message: "Invalid parentUnit ID",
      });
    }

    if (newParentId && String(newParentId) === String(id)) {
      return res.status(400).json({
        message: "An organizational unit cannot be its own parent",
      });
    }

    if (newParentId) {
      const parent = await OrganizationUnitModel.findOne({
        _id: newParentId,
        isActive: true,
      });

      if (!parent) {
        return res.status(400).json({
          message: "Parent organizational unit does not exist or is inactive",
        });
      }

      // Prevent circular organizational hierarchy.
      let ancestorId = parent._id;
      const visited = new Set();

      while (ancestorId) {
        const key = String(ancestorId);

        if (key === String(id)) {
          return res.status(400).json({
            message: "This change would create a circular hierarchy",
          });
        }

        if (visited.has(key)) break;
        visited.add(key);

        const ancestor = await OrganizationUnitModel.findById(ancestorId)
          .select("parentUnit")
          .lean();

        ancestorId = ancestor ? ancestor.parentUnit : null;
      }
    }

    updates.parentUnit = newParentId || null;
  }

  try {
    const unit = await OrganizationUnitModel.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true }
    ).populate("parentUnit", "code name_en unitType");

    return res.json({
      message: "Organization unit updated successfully",
      unit,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Organization unit code already exists",
      });
    }

    throw error;
  }
});

// Activate or deactivate organizational unit
const updateOrganizationUnitStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { isActive } = req.body;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({
      message: "Invalid organization unit ID",
    });
  }

  if (typeof isActive !== "boolean") {
    return res.status(400).json({
      message: "isActive must be true or false",
    });
  }

  const unit = await OrganizationUnitModel.findById(id);

  if (!unit) {
    return res.status(404).json({
      message: "Organization unit not found",
    });
  }

  if (!isActive) {
    const [childUnits, assignedUsers] = await Promise.all([
      OrganizationUnitModel.countDocuments({
        parentUnit: unit._id,
        isActive: true,
      }),
      UserModel.countDocuments({
        organizationUnitId: unit._id,
      }),
    ]);

    if (childUnits > 0 || assignedUsers > 0) {
      return res.status(409).json({
        message: "Cannot deactivate an organizational unit with active child units or assigned users",
        activeChildUnits: childUnits,
        assignedUsers,
      });
    }
  }

  unit.isActive = isActive;
  await unit.save();

  return res.json({
    message: `Organization unit ${isActive ? "activated" : "deactivated"} successfully`,
    unit,
  });
});

module.exports = {
  getOrganizationUnits,
  getOrganizationUnitById,
  createOrganizationUnit,
  updateOrganizationUnit,
  updateOrganizationUnitStatus,
};
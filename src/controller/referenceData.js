
const asyncHandler = require("express-async-handler");
const mongoose = require("mongoose");
const ReferenceDataModel = require("../models/referenceData");

const REFERENCE_GROUPS = [
  "Religion",
  "Category_of_site",
  "Type_of_site",
  "Period",
  "Style",
  "Site_medium",
  "Site_Remark",
];

// Validate parent category for site types
const validateParentCategory = async (group, parent_code) => {
  if (group !== "Type_of_site") {
    return parent_code == null || parent_code === "";
  }

  if (typeof parent_code !== "string" || !parent_code.trim()) {
    return false;
  }

  const parent = await ReferenceDataModel.findOne({
    group: "Category_of_site",
    code: parent_code.trim(),
    is_active: true,
  });

  return Boolean(parent);
};

// List reference data
const getReferenceData = asyncHandler(async (req, res) => {
  const { group, includeInactive } = req.query;

  const filter = {};

  if (group) {
    if (!REFERENCE_GROUPS.includes(group)) {
      return res.status(400).json({
        message: "Invalid reference data group",
      });
    }
    filter.group = group;
  }

  // Only administrators may view inactive records.
  const isAdmin = req.user?.role === "administrator";

  if (includeInactive === "true" && isAdmin) {
    // Include active and inactive records.
  } else {
    filter.is_active = true;
  }

  const records = await ReferenceDataModel.find(filter).lean();

records.sort((a, b) => {
  const groupOrder = a.group.localeCompare(b.group);
  if (groupOrder !== 0) return groupOrder;

  const sortOrder = (a.sort_order ?? 0) - (b.sort_order ?? 0);
    if (sortOrder !== 0) return sortOrder;

    return a.code.localeCompare(b.code, undefined, {
      numeric: true,
      sensitivity: "base",
    });
  });

  return res.json(records);
});
// Get reference data by ID
const getReferenceDataById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({
      message: "Invalid reference data ID",
    });
  }

  const record = await ReferenceDataModel.findById(id).lean();

  if (!record) {
    return res.status(404).json({
      message: "Reference data not found",
    });
  }

  if (!record.is_active && req.user?.role !== "administrator") {
    return res.status(404).json({
      message: "Reference data not found",
    });
  }

  return res.json(record);
});

// Create reference data
const createReferenceData = asyncHandler(async (req, res) => {
  const {
    group,
    code,
    name_kh,
    name_en = "",
    parent_code = null,
    sort_order = 0,
  } = req.body;

  if (
    !REFERENCE_GROUPS.includes(group) ||
    typeof code !== "string" ||
    !code.trim() ||
    typeof name_kh !== "string" ||
    !name_kh.trim() ||
    typeof name_en !== "string" ||
    !Number.isFinite(sort_order)
  ) {
    return res.status(400).json({
      message: "Invalid or missing reference data fields",
    });
  }

  const validParent = await validateParentCategory(
    group,
    parent_code
  );

  if (!validParent) {
    return res.status(400).json({
      message: "A valid active parent category is required for site types",
    });
  }

  try {
    const record = await ReferenceDataModel.create({
      group,
      code: code.trim(),
      name_kh: name_kh.trim(),
      name_en: name_en.trim(),
      parent_code:
        group === "Type_of_site" ? parent_code.trim() : null,
      sort_order,
    });

    return res.status(201).json({
      message: "Reference data created successfully",
      record,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "This reference data record already exists",
      });
    }
    throw error;
  }
});

// Update reference data
const updateReferenceData = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({
      message: "Invalid reference data ID",
    });
  }

  const record = await ReferenceDataModel.findById(id);

  if (!record) {
    return res.status(404).json({
      message: "Reference data not found",
    });
  }

  const {
    group,
    code,
    name_kh,
    name_en,
    parent_code,
    sort_order,
  } = req.body;

  const updates = {};

  if (group !== undefined) {
    if (!REFERENCE_GROUPS.includes(group)) {
      return res.status(400).json({
        message: "Invalid reference data group",
      });
    }
    updates.group = group;
  }

  if (code !== undefined) {
    if (typeof code !== "string" || !code.trim()) {
      return res.status(400).json({
        message: "Invalid reference code",
      });
    }
    updates.code = code.trim();
  }

  if (name_kh !== undefined) {
    if (typeof name_kh !== "string" || !name_kh.trim()) {
      return res.status(400).json({
        message: "Invalid Khmer name",
      });
    }
    updates.name_kh = name_kh.trim();
  }

  if (name_en !== undefined) {
    if (typeof name_en !== "string") {
      return res.status(400).json({
        message: "Invalid English name",
      });
    }
    updates.name_en = name_en.trim();
  }

  if (sort_order !== undefined) {
    if (!Number.isFinite(sort_order)) {
      return res.status(400).json({
        message: "Invalid sort order",
      });
    }
    updates.sort_order = sort_order;
  }

  const nextGroup = updates.group ?? record.group;
  const nextParent =
    parent_code !== undefined ? parent_code : record.parent_code;

  if (parent_code !== undefined) {
    if (parent_code !== null && typeof parent_code !== "string") {
      return res.status(400).json({
        message: "Invalid parent category code",
      });
    }
  }

  if (nextGroup === "Type_of_site") {
    const validParent = await validateParentCategory(
      nextGroup,
      nextParent
    );

    if (!validParent) {
      return res.status(400).json({
        message: "A valid active parent category is required for site types",
      });
    }

    updates.parent_code = nextParent.trim();
  } else {
    updates.parent_code = null;
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({
      message: "No valid fields provided",
    });
  }

  try {
    Object.assign(record, updates);
    await record.save();

    return res.json({
      message: "Reference data updated successfully",
      record,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "This reference data record already exists",
      });
    }
    throw error;
  }
});

// Activate or deactivate reference data
const updateReferenceDataStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { is_active } = req.body;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({
      message: "Invalid reference data ID",
    });
  }

  if (typeof is_active !== "boolean") {
    return res.status(400).json({
      message: "is_active must be true or false",
    });
  }

  const record = await ReferenceDataModel.findById(id);

  if (!record) {
    return res.status(404).json({
      message: "Reference data not found",
    });
  }
      // Prevent deactivating a category that still has active site types
    if (
      record.group === "Category_of_site" &&
      is_active === false
    ) {
      const activeChildren = await ReferenceDataModel.countDocuments({
        group: "Type_of_site",
        parent_code: record.code,
        is_active: true,
      });

      if (activeChildren > 0) {
        return res.status(400).json({
          message:
            "Cannot deactivate this category while active site types are assigned to it.",
        });
      }
    }
  record.is_active = is_active;
  await record.save();

  return res.json({
    message: `Reference data ${is_active ? "activated" : "deactivated"} successfully`,
    record,
  });
});

module.exports = {
  getReferenceData,
  getReferenceDataById,
  createReferenceData,
  updateReferenceData,
  updateReferenceDataStatus,
};

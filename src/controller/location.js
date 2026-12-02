
const asyncHandler = require("express-async-handler");
const mongoose = require("mongoose");
const fs = require("fs/promises");
const path = require("path");

const LocationModel = require("../models/location");
const ProvinceModel = require("../models/province");

const LOCATION_LEVELS = ["district", "commune", "village"];

const CHILD_LEVELS = {
  district: "commune",
  commune: "village",
};

// List locations
const getLocations = asyncHandler(async (req, res) => {
  const { level, parent_code, includeInactive } = req.query;

  if (!LOCATION_LEVELS.includes(level)) {
    return res.status(400).json({
      message: "A valid location level is required",
    });
  }

  const filter = { level };

  if (parent_code !== undefined) {
    if (
      typeof parent_code !== "string" ||
      !parent_code.trim()
    ) {
      return res.status(400).json({
        message: "Invalid parent code",
      });
    }

    filter.parent_code = parent_code.trim();
  }

  // Only administrators may view inactive locations.
  const isAdmin = req.user?.role === "administrator";

  if (!(includeInactive === "true" && isAdmin)) {
    filter.is_active = true;
  }

  const records = await LocationModel.find(filter).lean();

  records.sort((a, b) =>
    a.code.localeCompare(b.code, undefined, {
      numeric: true,
      sensitivity: "base",
    })
  );

  return res.json(records);
});

// Get location by ID
const getLocationById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({
      message: "Invalid location ID",
    });
  }

  const record = await LocationModel.findById(id).lean();

  if (!record) {
    return res.status(404).json({
      message: "Location not found",
    });
  }

  if (!record.is_active && req.user?.role !== "administrator") {
    return res.status(404).json({
      message: "Location not found",
    });
  }

  return res.json(record);
});


// Import districts, communes, and villages from prepared JSON files
const importLocations = asyncHandler(async (req, res) => {
  const dataDirectory = path.join(
    __dirname,
    "../../data/location"
  );

  // Safe by default: import must be explicitly requested.
  const dryRun = req.body?.dryRun !== false;
  const approveChanges = req.body?.approveChanges === true;

  const readJsonFile = async (filename) => {
    const filePath = path.join(dataDirectory, filename);
    const content = await fs.readFile(filePath, "utf8");
    const records = JSON.parse(content);

    if (!Array.isArray(records)) {
      throw new Error(`${filename} must contain a JSON array`);
    }

    return records;
  };

  // Read source data.
  const [districts, communes, villages] = await Promise.all([
    readJsonFile("districts.json"),
    readJsonFile("communes.json"),
    readJsonFile("villages.json"),
  ]);

  // Validate required fields and duplicate codes within each level.
  const validateRecords = (records, level) => {
    const codes = new Set();

    for (const record of records) {
      if (
        !record ||
        typeof record.code !== "string" ||
        !record.code.trim() ||
        typeof record.name_kh !== "string" ||
        !record.name_kh.trim() ||
        typeof record.name_en !== "string" ||
        typeof record.parent_code !== "string" ||
        !record.parent_code.trim()
      ) {
        throw new Error(
          `Invalid or missing fields in ${level} data`
        );
      }

      const code = record.code.trim();

      if (codes.has(code)) {
        throw new Error(
          `Duplicate ${level} code in import data: ${code}`
        );
      }

      codes.add(code);
    }

    return codes;
  };

  const districtCodes = validateRecords(districts, "district");
  const communeCodes = validateRecords(communes, "commune");
  validateRecords(villages, "village");

  // Map MEF province codes (01-25) to existing Province codes (KH-01 to KH-25).
  const provinceCodes = [
    ...new Set(
      districts.map((record) => {
        const code = record.parent_code.trim();

        if (!/^\d{2}$/.test(code)) {
          throw new Error(
            `Invalid province parent code in district data: ${code}`
          );
        }

        return `KH-${code}`;
      })
    ),
  ];

  // Check existing provinces. Province collection is read-only.
  const provinces = await ProvinceModel.find({
    code: { $in: provinceCodes },
    isActive: true,
  })
    .select("code")
    .lean();

  const existingProvinceCodes = new Set(
    provinces.map((province) => province.code)
  );

  const missingProvinces = provinceCodes.filter(
    (code) => !existingProvinceCodes.has(code)
  );

  if (missingProvinces.length > 0) {
    throw new Error(
      `Missing or inactive provinces: ${missingProvinces.join(", ")}`
    );
  }

  // Validate district-to-commune relationships.
  for (const record of communes) {
    if (!districtCodes.has(record.parent_code.trim())) {
      throw new Error(
        `Commune ${record.code} references unknown district ${record.parent_code}`
      );
    }
  }

  // Validate commune-to-village relationships.
  for (const record of villages) {
    if (!communeCodes.has(record.parent_code.trim())) {
      throw new Error(
        `Village ${record.code} references unknown commune ${record.parent_code}`
      );
    }
  }

  // Prepare normalized records.
  const locationRecords = [
    ...districts.map((record) => ({
      code: record.code.trim(),
      level: "district",
      name_kh: record.name_kh.trim(),
      name_en: record.name_en.trim(),
      parent_code: `KH-${record.parent_code.trim()}`,
    })),

    ...communes.map((record) => ({
      code: record.code.trim(),
      level: "commune",
      name_kh: record.name_kh.trim(),
      name_en: record.name_en.trim(),
      parent_code: record.parent_code.trim(),
    })),

    ...villages.map((record) => ({
      code: record.code.trim(),
      level: "village",
      name_kh: record.name_kh.trim(),
      name_en: record.name_en.trim(),
      parent_code: record.parent_code.trim(),
    })),
  ];

  // Check duplicate codes across all levels.
  const allCodes = new Set();

  for (const record of locationRecords) {
    if (allCodes.has(record.code)) {
      throw new Error(
        `Duplicate location code across levels: ${record.code}`
      );
    }

    allCodes.add(record.code);
  }

  // Compare source records with existing MongoDB records.
  const existingRecords = await LocationModel.find({
    code: { $in: locationRecords.map((record) => record.code) },
  })
    .select("code level name_kh name_en parent_code is_active")
    .lean();

  const existingMap = new Map(
    existingRecords.map((record) => [record.code, record])
  );

  const newRecords = [];
  const unchangedRecords = [];
  const changedRecords = [];

  for (const source of locationRecords) {
    const existing = existingMap.get(source.code);

    if (!existing) {
      newRecords.push(source);
      continue;
    }

    const differences = {};

    for (const field of [
      "level",
      "name_kh",
      "name_en",
      "parent_code",
    ]) {
      const oldValue = existing[field] ?? "";
      const newValue = source[field] ?? "";

      if (oldValue !== newValue) {
        differences[field] = {
          existing: oldValue,
          source: newValue,
        };
      }
    }

    if (Object.keys(differences).length > 0) {
      changedRecords.push({
        code: source.code,
        level: source.level,
        differences,
        sourceRecord: source,
      });
    } else {
      unchangedRecords.push(source);
    }
  }

  const summary = {
    districts: districts.length,
    communes: communes.length,
    villages: villages.length,
    total: locationRecords.length,
    existingInDatabase: existingRecords.length,
    newRecords: newRecords.length,
    unchangedRecords: unchangedRecords.length,
    changedRecords: changedRecords.length,
  };

  // Return preview without making database changes.
  if (dryRun) {
    return res.json({
      message: "Location import validation completed. No database changes made.",
      mode: "dry-run",
      summary,
      changesRequireApproval: changedRecords.length > 0,
      differences: changedRecords.slice(0, 100).map(
        ({ code, level, differences }) => ({
          code,
          level,
          differences,
        })
      ),
      differencesTruncated: changedRecords.length > 100,
    });
  }

  // Require explicit approval before updating existing records.
  if (changedRecords.length > 0 && !approveChanges) {
    return res.status(409).json({
      message:
        "Existing location records have differences. Review the dry-run results and explicitly approve changes before importing.",
      mode: "blocked",
      summary,
      changesRequireApproval: true,
      differences: changedRecords.slice(0, 100).map(
        ({ code, level, differences }) => ({
          code,
          level,
          differences,
        })
      ),
      differencesTruncated: changedRecords.length > 100,
      databaseChangesMade: false,
    });
  }

  // Import only new records and approved changed records.
  const recordsToImport = [
    ...newRecords,
    ...(approveChanges
      ? changedRecords.map((record) => record.sourceRecord)
      : []),
  ];

  let inserted = 0;
  let modified = 0;

  const batchSize = 1000;

  for (let i = 0; i < recordsToImport.length; i += batchSize) {
    const batch = recordsToImport.slice(i, i + batchSize);

    const operations = batch.map((record) => ({
      updateOne: {
        filter: { code: record.code },
        update: {
          $set: {
            level: record.level,
            name_kh: record.name_kh,
            name_en: record.name_en,
            parent_code: record.parent_code,
          },
          $setOnInsert: {
            is_active: true,
          },
        },
        upsert: true,
      },
    }));

    const result = await LocationModel.bulkWrite(operations, {
      ordered: true,
    });

    inserted += result.upsertedCount;
    modified += result.modifiedCount;
  }

  return res.json({
    message: "Location data import completed successfully",
    mode: "import",
    summary: {
      ...summary,
      inserted,
      modified,
      unchanged: unchangedRecords.length,
      skippedChanges: approveChanges ? 0 : changedRecords.length,
    },
    activationStatusPreserved: true,
    provinceCollectionModified: false,
  });
});


// Activate or deactivate a location
const updateLocationStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { is_active } = req.body;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({
      message: "Invalid location ID",
    });
  }

  if (typeof is_active !== "boolean") {
    return res.status(400).json({
      message: "is_active must be true or false",
    });
  }

  const record = await LocationModel.findById(id);

  if (!record) {
    return res.status(404).json({
      message: "Location not found",
    });
  }

  // Prevent deactivating a parent that has active children.
  const childLevel = CHILD_LEVELS[record.level];

  if (is_active === false && childLevel) {
    const activeChildren = await LocationModel.countDocuments({
      level: childLevel,
      parent_code: record.code,
      is_active: true,
    });

    if (activeChildren > 0) {
      return res.status(400).json({
        message:
          `Cannot deactivate this ${record.level} while active ${childLevel} records are assigned to it.`,
      });
    }
  }

  record.is_active = is_active;
  await record.save();

  return res.json({
    message: `Location ${is_active ? "activated" : "deactivated"} successfully`,
    record,
  });
});

module.exports = {
  getLocations,
  getLocationById,
  importLocations,
  updateLocationStatus,
};

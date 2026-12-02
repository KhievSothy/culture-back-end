// Safe validation-only preview for the ReferenceData import.
// This script NEVER inserts, updates, or deletes database records.

require("dotenv").config();

const mongoose = require("mongoose");
const dbConnect = require("../src/db/db");
const ReferenceData = require("../src/models/referenceData");

const DATA_FILE = process.argv[2] || "./data/reference-data-import.json";

const ALLOWED_GROUPS = new Set([
  "Religion",
  "Category_of_site",
  "Type_of_site",
  "Period",
  "Style",
  "Site_medium",
  "Site_Remark",
]);

function fail(message) {
  console.error(`ERROR: ${message}`);
}

async function main() {
  let hasErrors = false;

  const records = require(require("path").resolve(DATA_FILE));

  console.log("\n=== REFERENCE DATA DRY RUN ===");
  console.log(`Input file: ${DATA_FILE}`);
  console.log(`Records read: ${records.length}`);
  console.log("Mode: VALIDATION ONLY — NO DATABASE WRITES\n");

  if (!Array.isArray(records)) {
    throw new Error("Import file must contain a JSON array.");
  }

  const seenGroupCodes = new Set();
  const categoryCodesInFile = new Set();
  const counts = {};

  for (let i = 0; i < records.length; i += 1) {
    const r = records[i];
    const rowNo = i + 1;

    if (!r || typeof r !== "object") {
      fail(`Record ${rowNo} is not an object.`);
      hasErrors = true;
      continue;
    }

    if (!ALLOWED_GROUPS.has(r.group)) {
      fail(`Record ${rowNo}: invalid group "${r.group}".`);
      hasErrors = true;
    }

    for (const field of ["code", "name_kh"]) {
      if (typeof r[field] !== "string" || !r[field].trim()) {
        fail(`Record ${rowNo}: "${field}" is required.`);
        hasErrors = true;
      }
    }

    if (r.name_kh && r.name_kh !== r.name_kh.trim()) {
      fail(`Record ${rowNo}: name_kh contains leading/trailing whitespace.`);
      hasErrors = true;
    }

    if (r.group !== "Type_of_site" && r.parent_code != null && r.parent_code !== "") {
      fail(`Record ${rowNo}: only Type_of_site may have parent_code.`);
      hasErrors = true;
    }

    if (r.group === "Type_of_site" && !r.parent_code) {
      fail(`Record ${rowNo}: Type_of_site requires parent_code.`);
      hasErrors = true;
    }

    const key = `${r.group}::${r.code}`;
    if (seenGroupCodes.has(key)) {
      fail(`Record ${rowNo}: duplicate code "${r.code}" in group "${r.group}".`);
      hasErrors = true;
    }
    seenGroupCodes.add(key);

    if (r.group === "Category_of_site" && r.code) {
      categoryCodesInFile.add(String(r.code));
    }

    counts[r.group] = (counts[r.group] || 0) + 1;
  }

  if (records.length !== 73) {
    fail(`Expected 73 records, but found ${records.length}.`);
    hasErrors = true;
  }

  await dbConnect();

  // Check whether the database already contains any matching codes.
  const existing = await ReferenceData.find(
    {},
    { group: 1, code: 1, name_kh: 1, parent_code: 1 }
  ).lean();

  const existingKeys = new Set(existing.map((r) => `${r.group}::${r.code}`));

  for (const r of records) {
    if (r && r.group && r.code && existingKeys.has(`${r.group}::${r.code}`)) {
      fail(`Database already contains ${r.group} code ${r.code}.`);
      hasErrors = true;
    }
  }

  // A Type_of_site parent must exist as a Category_of_site in this import
  // or already exist in the database.
  const dbCategoryCodes = new Set(
    existing
      .filter((r) => r.group === "Category_of_site")
      .map((r) => String(r.code))
  );

  for (const r of records) {
    if (r && r.group === "Type_of_site" && r.parent_code) {
      const parent = String(r.parent_code);
      if (!categoryCodesInFile.has(parent) && !dbCategoryCodes.has(parent)) {
        fail(`Type_of_site code ${r.code} refers to missing category code ${parent}.`);
        hasErrors = true;
      }
    }
  }

  console.log("\nRecord counts by group:");
  for (const [group, count] of Object.entries(counts).sort()) {
    console.log(`  ${group}: ${count}`);
  }

  console.log(`\nExisting ReferenceData records in database: ${existing.length}`);
  console.log(`Validation result: ${hasErrors ? "FAILED — review errors above" : "PASSED"}`);
  console.log("Database changes made: NONE");

  if (hasErrors) {
    process.exitCode = 1;
  }
}

main()
  .catch((error) => {
    console.error("\nDry run failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect().catch(() => {});
  });

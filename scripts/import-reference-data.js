
// One-time ReferenceData import script.
// Safe by default: without --apply it only validates and previews.
// With --apply it inserts all records in a MongoDB transaction.

require("dotenv").config();

const mongoose = require("mongoose");
const dbConnect = require("../src/db/db");
const ReferenceData = require("../src/models/referenceData");
const path = require("path");

const DATA_FILE = path.resolve(
  process.argv.find((arg) => arg.startsWith("--file="))?.split("=")[1] ||
    "./data/reference-data-import.json"
);
const APPLY = process.argv.includes("--apply");

const ALLOWED_GROUPS = new Set([
  "Religion",
  "Category_of_site",
  "Type_of_site",
  "Period",
  "Style",
  "Site_medium",
  "Site_Remark",
]);

function validate(records) {
  if (!Array.isArray(records)) {
    return ["Import file must contain a JSON array."];
  }

  const errors = [];
  const seen = new Set();
  const categoryCodes = new Set(
    records
      .filter((r) => r && r.group === "Category_of_site")
      .map((r) => String(r.code))
  );

  if (records.length !== 73) {
    errors.push(`Expected 73 records; found ${records.length}.`);
  }

  records.forEach((r, index) => {
    const n = index + 1;

    if (!r || typeof r !== "object" || Array.isArray(r)) {
      errors.push(`Record ${n} is not a valid object.`);
      return;
    }

    if (!ALLOWED_GROUPS.has(r.group)) {
      errors.push(`Record ${n}: invalid group "${r.group}".`);
    }

    for (const field of ["code", "name_kh"]) {
      if (typeof r[field] !== "string" || !r[field].trim()) {
        errors.push(`Record ${n}: ${field} is required.`);
      }
    }

    if (
      r.group !== "Type_of_site" &&
      r.parent_code != null &&
      r.parent_code !== ""
    ) {
      errors.push(
        `Record ${n}: parent_code is only allowed for Type_of_site.`
      );
    }

    if (r.group === "Type_of_site") {
      if (!r.parent_code) {
        errors.push(`Record ${n}: Type_of_site requires parent_code.`);
      } else if (!categoryCodes.has(String(r.parent_code))) {
        errors.push(
          `Record ${n}: parent category ${r.parent_code} is not in this import file.`
        );
      }
    }

    const key = `${r.group}::${r.code}`;
    if (seen.has(key)) {
      errors.push(`Record ${n}: duplicate code ${r.code} in ${r.group}.`);
    }
    seen.add(key);
  });

  return errors;
}

async function main() {
  let session;

  try {
    const records = require(DATA_FILE);

    console.log("\n=== REFERENCE DATA IMPORT ===");
    console.log(`Input file: ${DATA_FILE}`);
    console.log(
      `Records read: ${Array.isArray(records) ? records.length : "not an array"}`
    );
    console.log(
      `Mode: ${APPLY ? "APPLY — DATABASE INSERT" : "PREVIEW ONLY"}\n`
    );

    const validationErrors = validate(records);

    if (validationErrors.length) {
      console.error("Validation failed:");
      validationErrors.forEach((e) => console.error(`- ${e}`));
      process.exitCode = 1;
      return;
    }

    await dbConnect();

    const existingCount = await ReferenceData.countDocuments({});
    console.log(`Existing ReferenceData records: ${existingCount}`);

    if (existingCount > 0) {
      throw new Error(
        "ReferenceData collection is not empty. Import stopped to prevent duplicate or mixed data."
      );
    }

    const counts = {};
    for (const r of records) {
      counts[r.group] = (counts[r.group] || 0) + 1;
    }

    console.log("Validated group counts:", counts);

    if (!APPLY) {
      console.log("\nValidation PASSED. No database changes made.");
      console.log("To insert, rerun this script with the --apply option.");
      return;
    }

    session = await mongoose.startSession();

    await session.withTransaction(async () => {
      await ReferenceData.insertMany(records, {
        ordered: true,
        session,
      });
    });

    const insertedCount = await ReferenceData.countDocuments({});

    if (insertedCount !== records.length) {
      throw new Error(
        `Post-import verification failed: expected ${records.length}, found ${insertedCount}.`
      );
    }

    console.log(
      `\nSUCCESS: ${insertedCount} ReferenceData records imported.`
    );
    console.log("No existing site or artifact records were modified.");
  } finally {
    if (session) await session.endSession();
    await mongoose.disconnect().catch(() => {});
  }
}

main().catch((error) => {
  console.error("\nIMPORT FAILED:", error.message);
  process.exitCode = 1;
});

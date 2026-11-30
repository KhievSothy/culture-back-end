
const fs = require("fs");
const path = require("path");

const UPLOAD_ROOT =
  process.env.IS_PRODUCTION === "true"
    ? "/app/uploads"
    : path.join(__dirname, "..", "..", "uploads");

const createSitePhotoDirectory = async (
  provinceCode,
  siteNumber,
  category
) => {
  const allowedCategories = [
    "site",
    "plan",
    "artifact",
    "satellite",
    "inscription",
    "other"
  ];

  if (!allowedCategories.includes(category)) {
    throw new Error("Invalid photo category");
  }

  // Prevent unsafe directory names
  const safeProvince = String(provinceCode).replace(
    /[^a-zA-Z0-9_-]/g,
    ""
  );

  const safeSiteNumber = String(siteNumber).replace(
    /[^a-zA-Z0-9_-]/g,
    ""
  );

  if (!safeProvince || !safeSiteNumber) {
    throw new Error("Invalid province code or site number");
  }

  const directory = path.join(
    UPLOAD_ROOT,
    "sites",
    safeProvince,
    safeSiteNumber,
    category
  );

  await fs.promises.mkdir(directory, {
    recursive: true
  });

  return directory;
};

module.exports = {
  UPLOAD_ROOT,
  createSitePhotoDirectory
};

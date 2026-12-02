
const mongoose = require("mongoose");

const referenceDataSchema = new mongoose.Schema(
  {
    group: {
      type: String,
      required: true,
      enum: [
        "Religion",
        "Category_of_site",
        "Type_of_site",
        "Period",
        "Style",
        "Site_medium",
        "Site_Remark",
      ],
      trim: true,
    },

    code: {
      type: String,
      required: true,
      trim: true,
    },

    name_kh: {
      type: String,
      required: true,
      trim: true,
    },

    name_en: {
      type: String,
      default: "",
      trim: true,
    },

    parent_code: {
      type: String,
      default: null,
      trim: true,
    },

    is_active: {
      type: Boolean,
      default: true,
    },

    sort_order: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Each reference-data group must have a unique code.
referenceDataSchema.index(
  { group: 1, code: 1 },
  { unique: true }
);

const ReferenceDataModel = mongoose.model(
  "ReferenceData",
  referenceDataSchema
);

module.exports = ReferenceDataModel;

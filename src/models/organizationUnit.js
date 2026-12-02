const mongoose = require("mongoose");

const organizationUnitSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },

    name_en: {
      type: String,
      required: true,
      trim: true,
    },

    name_km: {
      type: String,
      trim: true,
      default: "",
    },

    // Flexible organizational category:
    // ministry, general_department, department, office,
    // national_authority, provincial_department, or other.
    unitType: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },

    // Parent organizational unit; null for the top-level unit.
    parentUnit: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "OrganizationUnits",
      default: null,
    },

    description: {
      type: String,
      default: "",
      trim: true,
    },

    sortOrder: {
      type: Number,
      default: 0,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Users",
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

organizationUnitSchema.index({ parentUnit: 1, isActive: 1 });
organizationUnitSchema.index({ unitType: 1, isActive: 1 });

const OrganizationUnitModel = mongoose.model(
  "OrganizationUnits",
  organizationUnitSchema
);

module.exports = OrganizationUnitModel;
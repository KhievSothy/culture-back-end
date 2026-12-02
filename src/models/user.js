const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
    username: {
        type: String,
        required: true,
        unique: true,
        trim: true
    },
    firstname: {
        type: String,
        required: true,
        trim: true
    },
    lastname: {
        type: String,
        required: true,
        trim: true
    },
    dateOfBirth: {
        type: Date
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    createdDate: {
        type: Date,
        default: Date.now
    },
    password: {
        type: String,
        select: false
    },
    type: {
        type: String,
        default: "PW"
    },
    role: {
        type: String,
        enum: [
            "registrar",
            "reviewer",
            "approver",
            "administrator",
            "management"
        ],
        default: "registrar"
    },
    // Additional workflow permissions assigned by administrators
    permissions: {
        type: [{
            type: String,
            enum: [
                "site.register",
                "site.review",
                "site.approve",
                "site.manage"
            ]
        }],
        default: []
    },

    // Organizational assignment
    organizationUnitId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "OrganizationUnits",
        default: null
    },

    // Official position or job title
    position: {
        type: String,
        trim: true,
        default: ""
    },
    provinceId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Provinces",
        default: null
    },
    isActive: {
        type: Boolean,
        default: true
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Users",
        default: null
    }
});

const UserModel = mongoose.model("Users", userSchema);

module.exports = UserModel;
const asyncHandler = require("express-async-handler");
const bcrypt = require("bcrypt");
const mongoose = require("mongoose");
const zxcvbn = require("zxcvbn");

const UserModel = require("../models/user");
const SystemGuard = require("../models/systemGuard");
const ProvinceModel = require("../models/province");
const OrganizationUnitModel = require("../models/organizationUnit");

const ALLOWED_ROLES = [
  "registrar",
  "reviewer",
  "approver",
  "administrator",
  "management",
];

const ALLOWED_PERMISSIONS = [
  "site.register",
  "site.review",
  "site.approve",
  "site.manage",
];

const PASSWORD_ROUNDS = 12;

const validatePassword = (password, userInputs = []) => {
  if (typeof password !== "string") {
    return "Password must be a string";
  }

  if (Array.from(password).length < 15) {
    return "Password must contain at least 15 characters";
  }

  if (Buffer.byteLength(password, "utf8") > 72) {
    return "Password must not exceed 72 bytes";
  }

  if (!password.trim()) {
    return "Password cannot contain only spaces";
  }

  const strength = zxcvbn(password, userInputs);

  if (strength.score < 3) {
    return "Password is too weak. Please choose a stronger password or passphrase.";
  }

  return null;
};

const safeUser = (user) => {
  const data = user.toObject ? user.toObject() : { ...user };
  delete data.password;
  return data;
};

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const validateRole = (role) => {
  if (!ALLOWED_ROLES.includes(role)) {
    return "Invalid user role";
  }

  return null;
};

const validatePermissions = (permissions) => {
  if (!Array.isArray(permissions)) {
    return "Permissions must be an array";
  }

  const invalid = permissions.filter(
    (permission) => !ALLOWED_PERMISSIONS.includes(permission)
  );

  if (invalid.length > 0) {
    return `Invalid permissions: ${invalid.join(", ")}`;
  }

  return null;
};

const normalizeOptionalId = (value) =>
  value === "" || value === undefined ? null : value;

const validateObjectId = (value, fieldName) => {
  if (value !== null && !mongoose.isValidObjectId(value)) {
    return `Invalid ${fieldName}`;
  }

  return null;
};

const lockSystemGuard = async (guardId, session) => {
  const guard = await SystemGuard.findOneAndUpdate(
    { _id: guardId },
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
    const error = new Error(`SYSTEM_GUARD_NOT_INITIALIZED: ${guardId}`);
    error.code = "SYSTEM_GUARD_NOT_INITIALIZED";
    throw error;
  }
};

const withProvinceAssignmentGuard = async (operation) => {
  const session = await mongoose.startSession();

  try {
    let result;

    await session.withTransaction(async () => {
      await lockSystemGuard("province_assignment_guard", session);
      result = await operation(session);
    });

    return result;
  } finally {
    await session.endSession();
  }
};

const withAdministratorGuard = async (operation) => {
  const session = await mongoose.startSession();

  try {
    let result;

    await session.withTransaction(async () => {
      // Always acquire locks in this order.
      await lockSystemGuard("active_administrator_guard", session);
      await lockSystemGuard("province_assignment_guard", session);

      result = await operation(session);
    });

    return result;
  } finally {
    await session.endSession();
  }
};

// Validate optional province and organizational assignments.
const validateAssignments = async (
  provinceId,
  organizationUnitId,
  session
) => {
  if (provinceId) {
    const province = await ProvinceModel.findOne({
      _id: provinceId,
      isActive: true,
    })
      .select("_id")
      .session(session);

    if (!province) {
      const error = new Error("Province does not exist or is inactive");
      error.code = "INVALID_PROVINCE";
      throw error;
    }
  }

  if (organizationUnitId) {
    const unit = await OrganizationUnitModel.findOne({
      _id: organizationUnitId,
      isActive: true,
    })
      .select("_id")
      .session(session);

    if (!unit) {
      const error = new Error(
        "Organization unit does not exist or is inactive"
      );
      error.code = "INVALID_ORGANIZATION_UNIT";
      throw error;
    }
  }
};

// Create an account
const createUser = asyncHandler(async (req, res) => {
  const {
    username,
    firstname,
    lastname,
    email,
    password,
    role,
    provinceId,
    organizationUnitId,
    position,
    permissions,
    dateOfBirth,
  } = req.body;

  if (!username || !firstname || !lastname || !email || !password) {
    return res.status(400).json({
      message: "Username, firstname, lastname, email and password are required",
    });
  }

  const passwordError = validatePassword(password, [
    username,
    firstname,
    lastname,
    email,
  ]);

  if (passwordError) {
    return res.status(400).json({ message: passwordError });
  }

  const assignedRole = role || "registrar";
  const assignedProvince = normalizeOptionalId(provinceId);
  const assignedOrganization = normalizeOptionalId(organizationUnitId);
  const assignedPermissions = permissions === undefined ? [] : permissions;

  const roleError = validateRole(assignedRole);
  if (roleError) {
    return res.status(400).json({ message: roleError });
  }

  const permissionError = validatePermissions(assignedPermissions);
  if (permissionError) {
    return res.status(400).json({ message: permissionError });
  }

  const provinceError = validateObjectId(
    assignedProvince,
    "provinceId"
  );

  if (provinceError) {
    return res.status(400).json({ message: provinceError });
  }

  const organizationError = validateObjectId(
    assignedOrganization,
    "organizationUnitId"
  );

  if (organizationError) {
    return res.status(400).json({ message: organizationError });
  }

  if (position !== undefined && typeof position !== "string") {
    return res.status(400).json({
      message: "Position must be a string",
    });
  }

  const hashedPassword = await bcrypt.hash(password, PASSWORD_ROUNDS);

  try {
    const user = await withProvinceAssignmentGuard(async (session) => {
      await validateAssignments(
        assignedProvince,
        assignedOrganization,
        session
      );

      const newUser = new UserModel({
        username,
        firstname,
        lastname,
        email,
        password: hashedPassword,
        role: assignedRole,
        permissions: [...new Set(assignedPermissions)],
        provinceId: assignedProvince,
        organizationUnitId: assignedOrganization,
        position: position ? position.trim() : "",
        dateOfBirth: dateOfBirth || undefined,
        type: "PW",
        isActive: true,
        createdBy: req.user._id,
      });

      await newUser.save({ session });

      return newUser;
    });

    return res.status(201).json({
      message: "User account created successfully",
      user: safeUser(user),
    });
  } catch (error) {
    if (
      error.code === "INVALID_PROVINCE" ||
      error.code === "INVALID_ORGANIZATION_UNIT"
    ) {
      return res.status(400).json({ message: error.message });
    }

    if (error.code === 11000) {
      return res.status(409).json({
        message: "Username or email already exists",
      });
    }

    throw error;
  }
});

// Get accounts with optional search and filters
const getUsers = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(
    Math.max(parseInt(req.query.limit, 10) || 20, 1),
    100
  );

  const filter = {};

  if (req.query.role) {
    if (!ALLOWED_ROLES.includes(req.query.role)) {
      return res.status(400).json({ message: "Invalid role filter" });
    }

    filter.role = req.query.role;
  }

  if (req.query.provinceId) {
    if (!mongoose.isValidObjectId(req.query.provinceId)) {
      return res.status(400).json({ message: "Invalid provinceId" });
    }

    filter.provinceId = req.query.provinceId;
  }

  if (req.query.organizationUnitId) {
    if (!mongoose.isValidObjectId(req.query.organizationUnitId)) {
      return res.status(400).json({
        message: "Invalid organizationUnitId",
      });
    }

    filter.organizationUnitId = req.query.organizationUnitId;
  }

  if (req.query.permission) {
    if (!ALLOWED_PERMISSIONS.includes(req.query.permission)) {
      return res.status(400).json({ message: "Invalid permission filter" });
    }

    filter.permissions = req.query.permission;
  }

  if (req.query.isActive !== undefined) {
    if (!["true", "false"].includes(req.query.isActive)) {
      return res.status(400).json({ message: "Invalid isActive filter" });
    }

    filter.isActive = req.query.isActive === "true";
  }

  if (req.query.search) {
    const search = new RegExp(escapeRegex(req.query.search), "i");

    filter.$or = [
      { username: search },
      { firstname: search },
      { lastname: search },
      { email: search },
    ];
  }

  const [users, total] = await Promise.all([
    UserModel.find(filter)
      .select("-password")
      .populate("organizationUnitId", "code name_en name_km unitType")
      .sort({ createdDate: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),

    UserModel.countDocuments(filter),
  ]);

  return res.json({
    data: users,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  });
});

// Get one account
const getUserById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: "Invalid user ID" });
  }

  const user = await UserModel.findById(id)
    .select("-password")
    .populate("organizationUnitId", "code name_en name_km unitType");

  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  return res.json({ user });
});

// Update account details and administrator-assigned permissions
const updateUserById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: "Invalid user ID" });
  }

  const {
    username,
    firstname,
    lastname,
    email,
    dateOfBirth,
    password,
    role,
    provinceId,
    permissions,
    organizationUnitId,
    position,
  } = req.body;

  const isSelf = id === req.user._id.toString();

  const changesAssignments =
    role !== undefined ||
    provinceId !== undefined ||
    permissions !== undefined ||
    organizationUnitId !== undefined ||
    position !== undefined;

  if (isSelf && changesAssignments) {
    return res.status(403).json({
      message:
        "You cannot change your own role, permissions, organization, position or province assignment",
    });
  }

  if (role !== undefined) {
    const roleError = validateRole(role);

    if (roleError) {
      return res.status(400).json({ message: roleError });
    }
  }

  if (permissions !== undefined) {
    const permissionError = validatePermissions(permissions);

    if (permissionError) {
      return res.status(400).json({ message: permissionError });
    }
  }

  if (provinceId !== undefined) {
    const error = validateObjectId(
      normalizeOptionalId(provinceId),
      "provinceId"
    );

    if (error) {
      return res.status(400).json({ message: error });
    }
  }

  if (organizationUnitId !== undefined) {
    const error = validateObjectId(
      normalizeOptionalId(organizationUnitId),
      "organizationUnitId"
    );

    if (error) {
      return res.status(400).json({ message: error });
    }
  }

  if (position !== undefined && typeof position !== "string") {
    return res.status(400).json({
      message: "Position must be a string",
    });
  }

  const applyUpdates = async (user, session = null) => {
    if (!user) {
      const error = new Error("USER_NOT_FOUND");
      error.code = "USER_NOT_FOUND";
      throw error;
    }

    if (changesAssignments) {
      const newRole = role !== undefined ? role : user.role;

      const newProvince =
        provinceId !== undefined
          ? normalizeOptionalId(provinceId)
          : user.provinceId;

      const newOrganization =
        organizationUnitId !== undefined
          ? normalizeOptionalId(organizationUnitId)
          : user.organizationUnitId;

      await validateAssignments(
        newProvince,
        newOrganization,
        session
      );

      // Protect the last active Administrator.
      if (
        user.role === "administrator" &&
        user.isActive === true &&
        newRole !== "administrator"
      ) {
        let countQuery = UserModel.countDocuments({
          _id: { $ne: user._id },
          role: "administrator",
          isActive: true,
        });

        if (session) {
          countQuery = countQuery.session(session);
        }

        const anotherAdmin = await countQuery;

        if (anotherAdmin === 0) {
          const error = new Error("LAST_ACTIVE_ADMIN");
          error.code = "LAST_ACTIVE_ADMIN";
          throw error;
        }
      }

      user.role = newRole;
      user.provinceId = newProvince;
      user.organizationUnitId = newOrganization;

      if (permissions !== undefined) {
        user.permissions = [...new Set(permissions)];
      }

      if (position !== undefined) {
        user.position = position.trim();
      }
    }

    if (username !== undefined) user.username = username;
    if (firstname !== undefined) user.firstname = firstname;
    if (lastname !== undefined) user.lastname = lastname;
    if (email !== undefined) user.email = email;
    if (dateOfBirth !== undefined) user.dateOfBirth = dateOfBirth;

    if (password !== undefined) {
      const passwordError = validatePassword(password, [
        user.username,
        user.firstname,
        user.lastname,
        user.email,
      ]);

      if (passwordError) {
        const error = new Error(passwordError);
        error.code = "INVALID_PASSWORD";
        throw error;
      }

      user.password = await bcrypt.hash(password, PASSWORD_ROUNDS);
    }

    if (session) {
      await user.save({ session });
    } else {
      await user.save();
    }

    return user;
  };

  try {
    let updatedUser;

    if (changesAssignments) {
      updatedUser = await withAdministratorGuard(async (session) => {
        const user = await UserModel.findById(id)
          .select("+password")
          .session(session);

        return applyUpdates(user, session);
      });
    } else {
      const user = await UserModel.findById(id).select("+password");

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      updatedUser = await applyUpdates(user);
    }

    return res.json({
      message: "User account updated successfully",
      user: safeUser(updatedUser),
    });
  } catch (error) {
    if (error.code === "LAST_ACTIVE_ADMIN") {
      return res.status(409).json({
        message: "Cannot demote the last active Administrator",
      });
    }

    if (error.code === "USER_NOT_FOUND") {
      return res.status(404).json({ message: "User not found" });
    }

    if (
      error.code === "INVALID_PROVINCE" ||
      error.code === "INVALID_ORGANIZATION_UNIT" ||
      error.code === "INVALID_PASSWORD"
    ) {
      return res.status(400).json({ message: error.message });
    }

    if (error.code === 11000) {
      return res.status(409).json({
        message: "Username or email already exists",
      });
    }

    throw error;
  }
});

// Activate or deactivate an account
const updateUserStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { isActive } = req.body;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: "Invalid user ID" });
  }

  if (typeof isActive !== "boolean") {
    return res.status(400).json({
      message: "isActive must be true or false",
    });
  }

  if (id === req.user._id.toString()) {
    return res.status(403).json({
      message: "You cannot change your own account status",
    });
  }

  try {
    const updatedUser = await withAdministratorGuard(async (session) => {
      const user = await UserModel.findById(id).session(session);

      if (!user) {
        const error = new Error("USER_NOT_FOUND");
        error.code = "USER_NOT_FOUND";
        throw error;
      }

      if (
        user.role === "administrator" &&
        user.isActive === true &&
        isActive === false
      ) {
        const anotherAdmin = await UserModel.countDocuments({
          _id: { $ne: user._id },
          role: "administrator",
          isActive: true,
        }).session(session);

        if (anotherAdmin === 0) {
          const error = new Error("LAST_ACTIVE_ADMIN");
          error.code = "LAST_ACTIVE_ADMIN";
          throw error;
        }
      }

      user.isActive = isActive;
      await user.save({ session });

      return user;
    });

    return res.json({
      message: `User account ${isActive ? "activated" : "deactivated"} successfully`,
      user: safeUser(updatedUser),
    });
  } catch (error) {
    if (error.code === "LAST_ACTIVE_ADMIN") {
      return res.status(409).json({
        message: "Cannot deactivate the last active Administrator",
      });
    }

    if (error.code === "USER_NOT_FOUND") {
      return res.status(404).json({ message: "User not found" });
    }

    throw error;
  }
});

module.exports = {
  createUser,
  getUsers,
  getUserById,
  updateUserById,
  updateUserStatus,
};
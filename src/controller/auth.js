const asyncHandler = require("express-async-handler");
const bcrypt = require("bcrypt");
const UserModel = require("../models/user");
const { signJWT } = require("../utils");

// Email and password login only.
// Account registration is controlled by an Administrator.
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !email.trim() ||
    !password
  ) {
    return res.status(400).json({
      message: "Email and password are required",
    });
  }

  const user = await UserModel.findOne({
    email: email.toLowerCase().trim(),
  }).select("+password");

  if (!user || !user.password || user.type === "SSO") {
    return res.status(401).json({
      message: "Invalid email or password",
    });
  }

  // A. Reject inactive or unverified account status
  if (user.isActive !== true) {
    return res.status(403).json({
      message: "Your account is inactive. Please contact an Administrator.",
    });
  }

  // B. Reject missing or invalid roles
  const allowedRoles = [
    "registrar",
    "reviewer",
    "approver",
    "administrator",
    "management",
  ];

  if (!allowedRoles.includes(user.role)) {
    return res.status(403).json({
      message: "Your account role is invalid. Please contact an Administrator.",
    });
  }

  const compareResult = await bcrypt.compare(password, user.password);

  if (!compareResult) {
    return res.status(401).json({
      message: "Invalid email or password",
    });
  }

  const token = signJWT(
    user._id,
    user.email,
    user.username,
    user.firstname + " " + user.lastname
  );

  return res.json({ token });
});
const getMe = asyncHandler(async (req, res) => {
  const user = await UserModel.findById(req.user._id)
    .select(
      "username email firstname lastname role permissions organizationUnitId position provinceId isActive"
    );

  if (!user || user.isActive !== true) {
    return res.status(404).json({
      message: "User profile not found",
    });
  }

  return res.json({
    data: user,
  });
});
module.exports = { login, getMe };

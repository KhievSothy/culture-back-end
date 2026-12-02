
const { Strategy, ExtractJwt } = require("passport-jwt");
const UserModel = require("../../models/user");

require("dotenv").config();

const ALLOWED_ROLES = [
  "registrar",
  "reviewer",
  "approver",
  "administrator",
  "management",
];

const opts = {
  jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
  secretOrKey: process.env.JWT_SECRET,
};

const jwtStrategy = new Strategy(opts, async (payload, done) => {
  try {
    if (!payload || !payload.id) {
      return done(null, false);
    }

    const user = await UserModel.findById(payload.id);

    if (!user) {
      return done(null, false);
    }

    if (user.isActive !== true) {
      return done(null, false);
    }

    if (!ALLOWED_ROLES.includes(user.role)) {
      return done(null, false);
    }

    return done(null, user);
  } catch (error) {
    return done(error, false);
  }
});

module.exports = jwtStrategy;

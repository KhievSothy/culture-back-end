const jwt = require("jsonwebtoken");

function signJWT(id, email, username, fullname) {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured");
  }

  return jwt.sign(
    {
      id,
      email,
      username,
      fullname,
    },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );
}

module.exports = { signJWT };

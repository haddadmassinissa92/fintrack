// tests/auth.mobile.test.js
// Vérifie que l'authentification mobile (en-tête X-Client: mobile et Authorization: Bearer)
// reste bien active et compatible avec le site web (cookie httpOnly).

const jwt = require("jsonwebtoken");

function mockRes() {
  const res = {
    statusCode: 200,
    body: null,
    cookies: {},
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    cookie(name, value, opts) {
      this.cookies[name] = { value, opts };
      return this;
    },
  };
  return res;
}

describe("auth mobile integration", () => {
  const ORIGINAL_SECRET = process.env.JWT_SECRET;

  beforeAll(() => {
    process.env.JWT_SECRET = "test-mobile-secret";
  });

  afterAll(() => {
    process.env.JWT_SECRET = ORIGINAL_SECRET;
  });

  it("protectRoute accepte un jeton Authorization: Bearer <token>", async () => {
    const User = require("../models/user.model");
    const protectRoute = require("../middlewares/protectRoute");

    const fakeUser = {
      _id: "user123",
      username: "alex",
      email: "alex@example.com",
      tokenVersion: 0,
    };

    const origFindById = User.findById;
    User.findById = () => ({
      select: async () => fakeUser,
    });

    try {
      const token = jwt.sign({ userId: "user123", tokenVersion: 0 }, process.env.JWT_SECRET);
      const req = {
        cookies: {},
        get(header) {
          if (header.toLowerCase() === "authorization") return `Bearer ${token}`;
          return undefined;
        },
      };
      const res = mockRes();
      let nextCalled = false;

      await protectRoute(req, res, () => {
        nextCalled = true;
      });

      expect(nextCalled).toBe(true);
      expect(req.user).toEqual(fakeUser);
    } finally {
      User.findById = origFindById;
    }
  });

  it("protectRoute refuse une requête sans cookie ni Bearer", async () => {
    const protectRoute = require("../middlewares/protectRoute");
    const req = {
      cookies: {},
      get: () => undefined,
    };
    const res = mockRes();
    let nextCalled = false;

    await protectRoute(req, res, () => {
      nextCalled = true;
    });

    expect(nextCalled).toBe(false);
    expect(res.statusCode).toBe(401);
  });

  it("login renvoie un jeton dans le corps uniquement quand X-Client: mobile est présent", async () => {
    const bcrypt = require("bcryptjs");
    const User = require("../models/user.model");
    const { login } = require("../controllers/auth.controller");

    const origFindOne = User.findOne;
    const origCompare = bcrypt.compare;

    const fakeUser = {
      _id: "user123",
      username: "alex",
      email: "alex@example.com",
      password: "hashed-password",
      currency: "DZD",
      tokenVersion: 0,
      twoFactorEnabled: false,
    };

    User.findOne = async ({ email }) => (email === "alex@example.com" ? fakeUser : null);
    bcrypt.compare = async () => true;

    try {
      // 1. Requête mobile
      const mobileReq = {
        body: { email: "  Alex@Example.com ", password: "password123" },
        get(header) {
          return header.toLowerCase() === "x-client" ? "mobile" : undefined;
        },
      };
      const mobileRes = mockRes();
      await login(mobileReq, mobileRes);

      expect(mobileRes.statusCode).toBe(200);
      expect(typeof mobileRes.body.token).toBe("string");
      expect(mobileRes.body.email).toBe("alex@example.com");

      // 2. Requête navigateur web
      const webReq = {
        body: { email: "alex@example.com", password: "password123" },
        get: () => undefined,
      };
      const webRes = mockRes();
      await login(webReq, webRes);

      expect(webRes.statusCode).toBe(200);
      expect(webRes.body.token).toBe(undefined);
    } finally {
      User.findOne = origFindOne;
      bcrypt.compare = origCompare;
    }
  });

  it("signup renvoie un jeton dans le corps quand X-Client: mobile est présent", async () => {
    const bcrypt = require("bcryptjs");
    const User = require("../models/user.model");
    const Category = require("../models/category.model");
    const { signup } = require("../controllers/auth.controller");

    const origFindOne = User.findOne;
    const origCreate = User.create;
    const origGenSalt = bcrypt.genSalt;
    const origHash = bcrypt.hash;
    const origInsertMany = Category.insertMany;

    User.findOne = async () => null;
    bcrypt.genSalt = async () => "salt";
    bcrypt.hash = async () => "hashed-pw";
    User.create = async ({ username, email }) => ({
      _id: "newuser1",
      username,
      email,
      currency: "DZD",
      tokenVersion: 0,
    });
    Category.insertMany = async () => [];

    try {
      const mobileReq = {
        body: { username: "nadia", email: "Nadia@Example.com", password: "password123" },
        get(header) {
          return header.toLowerCase() === "x-client" ? "mobile" : undefined;
        },
      };
      const mobileRes = mockRes();
      await signup(mobileReq, mobileRes);

      expect(mobileRes.statusCode).toBe(201);
      expect(typeof mobileRes.body.token).toBe("string");
      expect(mobileRes.body.email).toBe("nadia@example.com");
      expect(mobileRes.body.twoFactorEnabled).toBe(false);
    } finally {
      User.findOne = origFindOne;
      User.create = origCreate;
      bcrypt.genSalt = origGenSalt;
      bcrypt.hash = origHash;
      Category.insertMany = origInsertMany;
    }
  });

  it("verifyLogin2FA accepte un code TOTP à 6 chiffres et renvoie un jeton sur mobile", async () => {
    const User = require("../models/user.model");
    const { verifyLogin2FA } = require("../controllers/auth.controller");
    const { generateBase32Secret, generateTOTP } = require("../totp.service");

    const secret = generateBase32Secret();
    const code6 = generateTOTP(secret);
    const preAuthToken = jwt.sign({ userId: "user2fa", isPreAuth: true }, process.env.JWT_SECRET, {
      expiresIn: "5m",
    });

    const origFindById = User.findById;
    User.findById = async () => ({
      _id: "user2fa",
      username: "karim",
      email: "karim@example.com",
      currency: "EUR",
      tokenVersion: 0,
      twoFactorEnabled: true,
      twoFactorSecret: secret,
      twoFactorBackupCodes: [],
    });

    try {
      const mobileReq = {
        body: { preAuthToken, code: code6 },
        get(header) {
          return header.toLowerCase() === "x-client" ? "mobile" : undefined;
        },
      };
      const mobileRes = mockRes();
      await verifyLogin2FA(mobileReq, mobileRes);

      expect(mobileRes.statusCode).toBe(200);
      expect(typeof mobileRes.body.token).toBe("string");
      expect(mobileRes.body.twoFactorEnabled).toBe(true);
    } finally {
      User.findById = origFindById;
    }
  });
});

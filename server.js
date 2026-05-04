require("dotenv").config();
const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const cors = require("cors");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();
const app = express();

app.use(cors());
app.use(express.json());

const JWT_SECRET = process.env.JWT_SECRET;

// middleware
const auth = (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.sendStatus(401);

  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.sendStatus(403);
  }
};

// login
app.post("/auth/login", async (req, res) => {
  const { username, password } = req.body;

  const user = await prisma.user.findUnique({ where: { username } });
  if (!user) return res.status(401).json({ message: "Sai tài khoản" });

  const ok = await bcrypt.compare(password, user.password);
  if (!ok) return res.status(401).json({ message: "Sai mật khẩu" });

  const token = jwt.sign(
    { id: user.id, role: user.role },
    JWT_SECRET,
    { expiresIn: "1d" }
  );

  res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      role: user.role
    }
  });
});

// contracts
app.get("/contracts", auth, async (req, res) => {
  const data = await prisma.contract.findMany({
    include: { payments: true }
  });
  res.json(data);
});

app.post("/contracts", auth, async (req, res) => {
  const c = req.body;

  const created = await prisma.contract.create({
    data: {
      ...c,
      payments: {
        create: c.payments || []
      }
    },
    include: { payments: true }
  });

  res.json(created);
});

app.put("/contracts/:id", auth, async (req, res) => {
  const { id } = req.params;
  const c = req.body;

  await prisma.payment.deleteMany({ where: { contractId: id } });

  const updated = await prisma.contract.update({
    where: { id },
    data: {
      ...c,
      payments: {
        create: c.payments || []
      }
    },
    include: { payments: true }
  });

  res.json(updated);
});

app.delete("/contracts/:id", auth, async (req, res) => {
  await prisma.contract.delete({ where: { id: req.params.id } });
  res.sendStatus(200);
});

const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log("Server running on " + PORT);
});
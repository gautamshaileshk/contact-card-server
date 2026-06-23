const express = require("express");
const mongoose = require("mongoose");
const http = require("http");
const cors = require("cors");
const bcrypt = require("bcrypt");
const moment = require("moment-timezone");
const jwt = require("jsonwebtoken");

const app = express();
const server = http.createServer(app);

app.use(express.json());
app.use(cors());

mongoose
  .connect("mongodb://localhost:27017/contactCardDB")
  .then(() => {
    console.log("MongoDB connected");
    createInitialAdminUser();
  })
  .catch((err) => console.log(err));

const User = mongoose.model(
  "User",
  new mongoose.Schema(
    {
      name: { type: String, required: [true, "Name is required"] },
      mobileNo: { type: String, required: [true, "Mobile Number is required"] },
      email: {
        type: String,
        required: [true, "Email is required"],
        match: [/.+\@.+\..+/, "Please fill a valid email address"],
      },
      mobileNo: { type: String, required: [true, "Mobile Number is required"] },
      companyName: {
        type: String,
        required: [true, "Company Name is required"],
      },
      website: {
        type: String,
        required: [true, "Website URL is required"],
      },
      deckUrl: {
        type: String,
        required: [true, "Deck URL is required"],
      },
    },
    { timestamps: true }
  )
);

const adminSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, "Username is required"],
      unique: true,
    },
    password: { type: String, required: [true, "Password is required"] },
  },
  { timestamps: true }
);

adminSchema.pre("save", async function (next) {
  if (this.isModified("password")) {
    this.password = await bcrypt.hash(this.password, 8);
  }
  next();
});

const Admin = mongoose.model("Admin", adminSchema);

async function createInitialAdminUser() {
  const adminExists = await Admin.findOne();
  if (!adminExists) {
    const adminUsername = "4Brains";
    const adminPassword = "T9#rF4!uG6&wQ8*";
    const admin = new Admin({
      username: adminUsername,
      password: adminPassword,
    });
    await admin.save();
    console.log("Initial admin user created");
  }
}

app.post("/admin/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    const admin = await Admin.findOne({ username });
    if (!admin || !(await bcrypt.compare(password, admin.password))) {
      return res.status(401).json({ error: "Invalid username or password" });
    }

    const payload = {
      id: admin._id,
      username: admin.username,
    };

    const token = jwt.sign(
      payload,
      "YliEFVIDX33gSyQVSB7gph_73Zz5Pzs0nMVIo5JupK0="
    );

    res.json({ message: "Admin logged in successfully", token });
  } catch (error) {
    console.error(error);
    return res
      .status(500)
      .json({ error: "An error occurred while processing your request" });
  }
});

const verifyToken = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader) {
    const token = authHeader.split(" ")[1];

    jwt.verify(
      token,
      "YliEFVIDX33gSyQVSB7gph_73Zz5Pzs0nMVIo5JupK0=",
      (err, user) => {
        if (err) {
          return res.status(403).json({ error: "Token is not valid" });
        }
        req.user = user;
        next();
      }
    );
  } else {
    res.status(401).json({ error: "A token is required for authentication" });
  }
};

app.post("/add-user", verifyToken, async (req, res) => {
  const { name, mobileNo, email, companyName, website, deckUrl } = req.body;

  if (!name || !mobileNo || !email || !companyName || !website || !deckUrl) {
    return res.status(400).json({ error: "All fields are required" });
  }

  try {
    const user = new User({
      name,
      mobileNo,
      email,
      companyName,
      website,
      deckUrl,
    });
    await user.save();

    res.json(user);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get("/users-list", verifyToken, async (req, res) => {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.patch("/edit-user/:id", verifyToken, async (req, res) => {
  const { id } = req.params;
  const { name, mobileNo, email, companyName, website, deckUrl } = req.body;

  if (!name || !mobileNo || !email || !companyName || !website || !deckUrl) {
    return res.status(400).json({ error: "All fields are required." });
  }

  try {
    const updatedUser = await User.findByIdAndUpdate(
      id,
      { name, mobileNo, email, companyName, website, deckUrl },
      { new: true, runValidators: true }
    );

    if (!updatedUser) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json(updatedUser);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ error: "An error occurred while updating the user" });
  }
});

app.get("/get-user/:id", async (req, res) => {
  const { id } = req.params;

  try {
    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json(user);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ error: "An error occurred while fetching the user data" });
  }
});

app.delete("/delete-user/:id", verifyToken, async (req, res) => {
  const { id } = req.params;

  try {
    const deletedUser = await User.findByIdAndDelete(id);

    if (!deletedUser) {
      return res.status(404).json({ error: "User not found" });
    }

    res
      .status(200)
      .json({ message: "User successfully deleted", deletedUser: deletedUser });
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ error: "An error occurred while deleting the user" });
  }
});

const PORT = 4531;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));

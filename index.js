const express = require("express");
const mongoose = require("mongoose");
const Student = require("./models/student");
const redisClient = require("./redis");

const app = express();
app.use(express.json());

mongoose
  .connect(
    "mongodb+srv://hungnhatnheo271:hung271@cluster0.88zjbj2.mongodb.net/schooldb"
  )
  .then(() => console.log(" MongoDB connected"))
  .catch((err) => console.error(" Mongo error:", err.message));


app.get("/api/v1/student/seed", async (req, res) => {
  try {
    const TOTAL = 1_000_000;
    const BATCH_SIZE = 10_000;

    for (let i = 0; i < TOTAL; i += BATCH_SIZE) {
      const students = [];

      for (let j = 0; j < BATCH_SIZE; j++) {
        const index = i + j;
        students.push({
          name: `Student ${index}`,
          email: `student${index}@gmail.com`,
          age: Math.floor(Math.random() * 10) + 18,
        });
      }

      await Student.insertMany(students);
      console.log(`Inserted ${i + BATCH_SIZE}`);
    }

    res.json({ message: "Seed success" });
  } catch (err) {
    res.status(500).json(err.message);
  }
});

app.get("/api/v1/student", async (req, res) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const cacheKey = `students:page=${page}:limit=${limit}`;

    const cached = await redisClient.get(cacheKey);
    if (cached) {
      console.log(" From Redis");
      return res.json(JSON.parse(cached));
    }

    console.log(" From MongoDB");
    const [data, total] = await Promise.all([
      Student.find().skip(skip).limit(limit),
      Student.countDocuments(),
    ]);

    const result = {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      data,
    };

    await redisClient.setEx(cacheKey, 60, JSON.stringify(result));

    res.json(result);
  } catch (err) {
    res.status(500).json(err.message);
  }
});


app.get("/api/v1/student/:id", async (req, res) => {
  try {
    const key = `student:${req.params.id}`;

    const cached = await redisClient.get(key);
    if (cached) {
      console.log(" Student from Redis");
      return res.json(JSON.parse(cached));
    }

    const student = await Student.findById(req.params.id);
    if (!student) return res.status(404).json("Not found");

    await redisClient.setEx(key, 60, JSON.stringify(student));
    res.json(student);
  } catch (err) {
    res.status(400).json("Invalid ID");
  }
});


app.post("/api/v1/student", async (req, res) => {
  try {
    const student = await Student.create(req.body);

    
    await redisClient.del("students:*");

    res.status(201).json(student);
  } catch (err) {
    res.status(500).json(err.message);
  }
});


app.put("/api/v1/student/:id", async (req, res) => {
  try {
    const updated = await Student.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true }
    );

    await redisClient.del(`student:${req.params.id}`);

    res.json(updated);
  } catch (err) {
    res.status(500).json(err.message);
  }
});


app.delete("/api/v1/student/:id", async (req, res) => {
  try {
    await Student.findByIdAndDelete(req.params.id);
    await redisClient.del(`student:${req.params.id}`);
    res.json({ message: "Deleted" });
  } catch (err) {
    res.status(500).json(err.message);
  }
});


app.listen(3000, () => {
  console.log(" Server running on port 3000");
});

const mongoose = require("mongoose");

const studentSchema = new mongoose.Schema(
  {
    name: { type: String, index: true },
    email: String,
    age: { type: Number, index: true },
  },
  { timestamps: true }
);

studentSchema.index({ name: "text" });

module.exports = mongoose.model("Student", studentSchema);

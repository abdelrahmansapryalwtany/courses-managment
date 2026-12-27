import mongoose from "mongoose";

const courseSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    description: {
      type: String,
      default: "Comprehensive hands-on course with AI-powered assessment.",
    },
    category: { type: String, default: "Software Engineering", index: true },
    level: {
      type: String,
      enum: ["Beginner", "Intermediate", "Advanced"],
      default: "Intermediate",
    },
    instructor: { type: String, default: "Abdelrahman Alwtany" },
    duration: { type: String, default: "12 Hours" },
    image: { type: String, default: "" },
    stock: { type: Number, default: 50 },
    rating: {
      rate: { type: Number, default: 4.8 },
      count: { type: Number, default: 100 },
    },
    syllabus: { type: [String], default: [] },
  },
  { timestamps: true },
);

const Course = mongoose.model("Course", courseSchema);
export default Course;

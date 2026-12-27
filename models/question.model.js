import mongoose from "mongoose";

const questionSchema = new mongoose.Schema(
  {
    category: { type: String, required: true, index: true },
    level: {
      type: String,
      enum: ["Beginner", "Intermediate", "Advanced"],
      default: "Intermediate",
    },
    question: { type: String, required: true },
    options: {
      type: [String],
      required: true,
      validate: [(arr) => arr.length >= 2, "At least 2 options are required"],
    },
    correctAnswer: { type: String, required: true },
    explanation: { type: String, default: "" },
  },
  { timestamps: true },
);

const Question = mongoose.model("Question", questionSchema);
export default Question;

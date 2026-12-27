import mongoose from "mongoose";

const examResultSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: true,
    },
    examType: {
      type: String,
      enum: ["STANDARD_BANK", "AI_QUIZ", "AI_INTERVIEW"],
      required: true,
    },
    score: { type: Number, required: true },
    totalQuestions: { type: Number, required: true },
    percentage: { type: Number, required: true },
    passed: { type: Boolean, required: true },
    feedback: { type: String, default: "" },
    details: { type: Array, default: [] },
  },
  { timestamps: true },
);

const ExamResult = mongoose.model("ExamResult", examResultSchema);
export default ExamResult;

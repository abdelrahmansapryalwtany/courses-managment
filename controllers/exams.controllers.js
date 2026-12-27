import Course from "../models/course.model.js";
import Question from "../models/question.model.js";
import ExamResult from "../models/examResult.model.js";
import appError from "../utils/appError.js";
import { FAIL, SUCCESS } from "../utils/httpStatusTest.js";
import { asyncWrapper } from "../middlewares/asyncWrapper.js";
import {
  generateCourseQuizWithAI,
  conductMicro1InterviewTurn,
} from "../services/aiExamService.js";

// 1. جلب أسئلة الاختبار القياسي من بنك الأسئلة في MongoDB
const getStandardBankExam = asyncWrapper(async (req, res, next) => {
  const course = await Course.findById(req.params.courseId);
  if (!course) return next(appError.create("Course not found", 404, FAIL));

  const limit = Math.min(+req.query.limit || 10, 20);

  // سحب أسئلة عشوائية من نفس تخصص الكورس، وإن لم تكفِ نكمل من باقي البنك
  let questions = await Question.aggregate([
    { $match: { category: course.category } },
    { $sample: { size: limit } },
  ]);

  if (questions.length < limit) {
    const extra = await Question.aggregate([
      { $match: { category: { $ne: course.category } } },
      { $sample: { size: limit - questions.length } },
    ]);
    questions = [...questions, ...extra];
  }

  // إخفاء الإجابة الصحيحة عن الواجهة قبل التسليم
  const sanitizedQuestions = questions.map((q) => ({
    _id: q._id,
    question: q.question,
    options: q.options,
  }));

  res.json({
    status: SUCCESS,
    data: {
      courseTitle: course.title,
      examType: "STANDARD_BANK",
      durationMinutes: 15,
      questions: sanitizedQuestions,
    },
  });
});

// 2. توليد اختبار جديد بالذكاء الاصطناعي (Gemini AI)
const generateAiQuiz = asyncWrapper(async (req, res, next) => {
  const course = await Course.findById(req.params.courseId);
  if (!course) return next(appError.create("Course not found", 404, FAIL));

  const count = Math.min(+req.body.count || 5, 10);
  const questions = await generateCourseQuizWithAI(course, count);

  res.json({
    status: SUCCESS,
    data: {
      courseTitle: course.title,
      examType: "AI_QUIZ",
      durationMinutes: 10,
      questions,
    },
  });
});

// 3. تصحيح وحفظ نتيجة الاختبار (القياسي أو AI Quiz)
const submitQuizResult = asyncWrapper(async (req, res, next) => {
  const course = await Course.findById(req.params.courseId);
  if (!course) return next(appError.create("Course not found", 404, FAIL));

  const { examType, submissions } = req.body;
  // submissions = [{ questionId?, question, options?, selectedOption, correctAnswer?, explanation? }]
  if (!Array.isArray(submissions) || submissions.length === 0) {
    return next(appError.create("Submissions array is required", 400, FAIL));
  }

  let score = 0;
  const evaluatedDetails = [];

  for (const item of submissions) {
    let correctAnswer = item.correctAnswer;
    let explanation = item.explanation || "";

    // إذا كان من بنك الأسئلة نجلب الإجابة الصحيحة من قاعدة البيانات للأمان
    if (examType === "STANDARD_BANK" && item.questionId) {
      const dbQuestion = await Question.findById(item.questionId);
      if (dbQuestion) {
        correctAnswer = dbQuestion.correctAnswer;
        explanation = dbQuestion.explanation;
      }
    }

    const isCorrect =
      String(item.selectedOption || "").trim() ===
      String(correctAnswer || "").trim();
    if (isCorrect) score++;

    evaluatedDetails.push({
      question: item.question,
      selectedOption: item.selectedOption || "Not Answered",
      correctAnswer,
      isCorrect,
      explanation,
    });
  }

  const totalQuestions = submissions.length;
  const percentage = Math.round((score / totalQuestions) * 100);
  const passed = percentage >= 70;

  const result = await ExamResult.create({
    user: req.user.id,
    course: course._id,
    examType: examType || "STANDARD_BANK",
    score,
    totalQuestions,
    percentage,
    passed,
    feedback: passed
      ? "Congratulations! You passed the assessment and unlocked your certificate."
      : "Score below 70%. Review the explanations below and try again.",
    details: evaluatedDetails,
  });

  res.status(201).json({ status: SUCCESS, data: { result } });
});

// 4. محاكاة مقابلة micro1 التقنية التفاعلية بالـ AI
const handleMicro1Interview = asyncWrapper(async (req, res, next) => {
  const course = await Course.findById(req.params.courseId);
  if (!course) return next(appError.create("Course not found", 404, FAIL));

  const { history = [] } = req.body;
  const aiTurn = await conductMicro1InterviewTurn(course, history);

  // إذا اكتملت المقابلة نحفظ النتيجة في سجل الطالب
  if (aiTurn.completed) {
    const percentage = Math.min(Math.max(Number(aiTurn.score) || 0, 0), 100);
    const passed = percentage >= 70;

    const savedResult = await ExamResult.create({
      user: req.user.id,
      course: course._id,
      examType: "AI_INTERVIEW",
      score: percentage,
      totalQuestions: 100,
      percentage,
      passed,
      feedback: aiTurn.feedback,
      details: aiTurn.questionEvaluations || [],
    });

    return res.json({
      status: SUCCESS,
      data: {
        completed: true,
        evaluation: aiTurn,
        result: savedResult,
      },
    });
  }

  res.json({
    status: SUCCESS,
    data: aiTurn,
  });
});

// 5. جلب سجل نتائج واختبارات الطالب
const getMyExamResults = asyncWrapper(async (req, res) => {
  const results = await ExamResult.find({ user: req.user.id })
    .populate("course", "title category level image")
    .sort({ createdAt: -1 });

  res.json({ status: SUCCESS, data: { results } });
});

export default {
  getStandardBankExam,
  generateAiQuiz,
  submitQuizResult,
  handleMicro1Interview,
  getMyExamResults,
};

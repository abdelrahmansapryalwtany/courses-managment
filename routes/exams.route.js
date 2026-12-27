import express from "express";
import examsControllers from "../controllers/exams.controllers.js";
import { verifyToken } from "../middlewares/verifyToken.js";

const examsRouter = express.Router();

/**
 * @swagger
 * /api/exams/my-results:
 *   get:
 *     summary: Get all exam and AI interview results for the authenticated student
 *     tags: [Exams & AI Assessment]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of exam results
 */
examsRouter.get("/my-results", verifyToken, examsControllers.getMyExamResults);

/**
 * @swagger
 * /api/exams/{courseId}/standard:
 *   get:
 *     summary: Start a timed exam pulled from the MongoDB Question Bank
 *     tags: [Exams & AI Assessment]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: courseId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Randomized questions from the Question Bank
 */
examsRouter.get(
  "/:courseId/standard",
  verifyToken,
  examsControllers.getStandardBankExam,
);

/**
 * @swagger
 * /api/exams/{courseId}/ai-quiz:
 *   post:
 *     summary: Generate a dynamic multiple-choice quiz using Gemini AI
 *     tags: [Exams & AI Assessment]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: courseId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: AI-generated quiz questions
 */
examsRouter.post(
  "/:courseId/ai-quiz",
  verifyToken,
  examsControllers.generateAiQuiz,
);

/**
 * @swagger
 * /api/exams/{courseId}/submit:
 *   post:
 *     summary: Submit quiz answers for automated grading and certificate eligibility
 *     tags: [Exams & AI Assessment]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: courseId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       201:
 *         description: Graded exam result
 */
examsRouter.post(
  "/:courseId/submit",
  verifyToken,
  examsControllers.submitQuizResult,
);

/**
 * @swagger
 * /api/exams/{courseId}/ai-interview:
 *   post:
 *     summary: Conduct an interactive micro1-style AI technical interview turn
 *     tags: [Exams & AI Assessment]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: courseId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Next interview question or final scorecard evaluation
 */
examsRouter.post(
  "/:courseId/ai-interview",
  verifyToken,
  examsControllers.handleMicro1Interview,
);

export default examsRouter;

// import express from "express";
// import coursesControllers from "../controllers/courses.controllers.js";
// import { validationSchema } from "../middlewares/validationSchema.js";
// import { verifyToken } from "../middlewares/verifyToken.js";
// import userRoles from "../utils/userRoles.js";
// import allowedTo from "../middlewares/allowedTo.js";

// const coursesRouter = express.Router();

// /**
//  * @swagger
//  * /api/courses:
//  *   get:
//  *     summary: Get all courses
//  *     tags: [Courses]
//  *     responses:
//  *       200:
//  *         description: List of courses
//  *   post:
//  *     summary: Add a new course (Authenticated users)
//  *     tags: [Courses]
//  *     security:
//  *       - bearerAuth: []
//  *     requestBody:
//  *       required: true
//  *       content:
//  *         application/json:
//  *           schema:
//  *             type: object
//  *             required: [title, price]
//  *             properties:
//  *               title:
//  *                 type: string
//  *                 example: Node.js Microservices Architecture
//  *               price:
//  *                 type: number
//  *                 example: 120
//  *     responses:
//  *       201:
//  *         description: Course created successfully
//  */
// coursesRouter
//   .route("/")
//   .get(coursesControllers.getAllCourses)
//   .post(verifyToken, validationSchema(), coursesControllers.addCourse);

// /**
//  * @swagger
//  * /api/courses/{courseId}:
//  *   get:
//  *     summary: Get single course by ID
//  *     tags: [Courses]
//  *     parameters:
//  *       - in: path
//  *         name: courseId
//  *         required: true
//  *         schema:
//  *           type: string
//  *     responses:
//  *       200:
//  *         description: Course details
//  *   patch:
//  *     summary: Update course details
//  *     tags: [Courses]
//  *     parameters:
//  *       - in: path
//  *         name: courseId
//  *         required: true
//  *         schema:
//  *           type: string
//  *     requestBody:
//  *       content:
//  *         application/json:
//  *           schema:
//  *             type: object
//  *             properties:
//  *               title:
//  *                 type: string
//  *               price:
//  *                 type: number
//  *     responses:
//  *       200:
//  *         description: Course updated
//  *   delete:
//  *     summary: Delete a course (ADMIN / MANAGER)
//  *     tags: [Courses]
//  *     security:
//  *       - bearerAuth: []
//  *     parameters:
//  *       - in: path
//  *         name: courseId
//  *         required: true
//  *         schema:
//  *           type: string
//  *     responses:
//  *       200:
//  *         description: Course deleted
//  */
// coursesRouter
//   .route("/:courseId")
//   .get(coursesControllers.getCourse)
//   .patch(coursesControllers.updateCourse)
//   .delete(
//     verifyToken,
//     allowedTo(userRoles.ADMIN, userRoles.MANAGER),
//     coursesControllers.deleteCourse,
//   );

// export default coursesRouter;

import express from "express";
import multer from "multer";
import coursesControllers from "../controllers/courses.controllers.js";
import { verifyToken } from "../middlewares/verifyToken.js";
import allowedTo from "../middlewares/allowedTo.js";
import userRoles from "../utils/userRoles.js";
import appError from "../utils/appError.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(appError.create("Only image files are allowed!", 400), false);
    }
  },
});

const coursesRouter = express.Router();

/**
 * @swagger
 * /api/courses:
 *   get:
 *     summary: Get all courses with pagination, search, and category/level filtering
 *     tags: [Courses]
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           example: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           example: 12
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *           example: Backend Development
 *       - in: query
 *         name: level
 *         schema:
 *           type: string
 *           enum: [Beginner, Intermediate, Advanced]
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Paginated list of courses
 *   post:
 *     summary: Add a new course with Cloudinary image upload (ADMIN / MANAGER)
 *     tags: [Courses]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [title, price]
 *             properties:
 *               title:
 *                 type: string
 *                 example: Node.js Microservices Architecture
 *               price:
 *                 type: number
 *                 example: 89.99
 *               description:
 *                 type: string
 *               category:
 *                 type: string
 *                 example: Backend Development
 *               level:
 *                 type: string
 *                 enum: [Beginner, Intermediate, Advanced]
 *               instructor:
 *                 type: string
 *               duration:
 *                 type: string
 *                 example: 16 Hours
 *               syllabus:
 *                 type: string
 *                 example: REST APIs, JWT Auth, Webhooks, Unit Testing
 *               image:
 *                 type: string
 *                 format: binary
 *     responses:
 *       201:
 *         description: Course created successfully
 */
coursesRouter
  .route("/")
  .get(coursesControllers.getAllCourses)
  .post(
    verifyToken,
    allowedTo(userRoles.ADMIN, userRoles.MANAGER),
    upload.single("image"),
    coursesControllers.addCourse,
  );

/**
 * @swagger
 * /api/courses/categories:
 *   get:
 *     summary: Get all distinct course categories
 *     tags: [Courses]
 *     responses:
 *       200:
 *         description: List of course categories
 */
coursesRouter.route("/categories").get(coursesControllers.getCategories);

/**
 * @swagger
 * /api/courses/category/{category}:
 *   get:
 *     summary: Get courses filtered by category name
 *     tags: [Courses]
 *     parameters:
 *       - in: path
 *         name: category
 *         required: true
 *         schema:
 *           type: string
 *           example: Backend Development
 *     responses:
 *       200:
 *         description: Courses in the requested category
 */
coursesRouter
  .route("/category/:category")
  .get(coursesControllers.getCategoryCourses);

/**
 * @swagger
 * /api/courses/{courseId}:
 *   get:
 *     summary: Get single course details by ID
 *     tags: [Courses]
 *     parameters:
 *       - in: path
 *         name: courseId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Course details
 *       404:
 *         description: Course not found
 *   patch:
 *     summary: Update course details or image (ADMIN / MANAGER)
 *     tags: [Courses]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: courseId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *               price:
 *                 type: number
 *               category:
 *                 type: string
 *               level:
 *                 type: string
 *               image:
 *                 type: string
 *                 format: binary
 *     responses:
 *       200:
 *         description: Course updated successfully
 *   delete:
 *     summary: Delete a course (ADMIN / MANAGER)
 *     tags: [Courses]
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
 *         description: Course deleted successfully
 */
coursesRouter
  .route("/:courseId")
  .get(coursesControllers.getCourse)
  .patch(
    verifyToken,
    allowedTo(userRoles.ADMIN, userRoles.MANAGER),
    upload.single("image"),
    coursesControllers.updateCourse,
  )
  .delete(
    verifyToken,
    allowedTo(userRoles.ADMIN, userRoles.MANAGER),
    coursesControllers.deleteCourse,
  );

export default coursesRouter;

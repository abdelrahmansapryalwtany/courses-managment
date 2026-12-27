// // import { courses } from "../data/courses.js"
// import { validationResult } from "express-validator";

// import { SUCCESS, FAIL } from "../utils/httpStatusTest.js";

// import Course from "../models/course.model.js";

// import appError from "../utils/appError.js";

// import { asyncWrapper } from "../middlewares/asyncWrapper.js";

// const getAllCourses = asyncWrapper(
//     async (req, res) => {

//         const limit = +req.query.limit || 10;
//         const page = +req.query.page || 1;
//         const offset = (page - 1) * limit;

//         const courses = await Course.find({}, { "__v": false }).limit(limit).skip(offset);
//         res.json({ status: SUCCESS, data: { courses } });
//     })

// const getCourse = asyncWrapper(
//     async (req, res, next) => {

//         const course = await Course.findById(req.params.courseId);
//         if (!course) {
//             const error = appError.create('Course not found', 404, FAIL);
//             return next(error);
//         }
//         return res.json({ status: SUCCESS, data: { course } })
//     })

// const addCourse = asyncWrapper(
//     async (req, res, next) => {
//         const errors = validationResult(req);
//         if (!errors.isEmpty()) {
//             const error = appError.create(errors.array(), 400, FAIL);
//             return next(error);
//         }
//         const newCourse = new Course(req.body);
//         await newCourse.save();

//         return res.status(201).json({ status: SUCCESS, data: { course: newCourse } });
//     })

// const updateCourse = asyncWrapper(
//     async (req, res, next) => {
//         const courseId = req.params.courseId;
//         const updatedCourse = await Course.findByIdAndUpdate(courseId, { $set: { ...req.body } }, { returnDocument: "after" });
//         return res.status(200).json({ status: SUCCESS, data: { course: updatedCourse } })
// })

// const deleteCourse = asyncWrapper(
//     async (req, res, next) => {
//         await Course.findByIdAndDelete(req.params.courseId);
//         return res.status(200).json({ status: SUCCESS, data: null })
//     }
// )

// export default {
//     getAllCourses,
//     getCourse,
//     addCourse,
//     updateCourse,
//     deleteCourse
// }

import { SUCCESS, FAIL } from "../utils/httpStatusTest.js";
import Course from "../models/course.model.js";
import appError from "../utils/appError.js";
import { asyncWrapper } from "../middlewares/asyncWrapper.js";
import { uploadCourseImageToCloudinary } from "../utils/cloudinary.js";

const getAllCourses = asyncWrapper(async (req, res) => {
  const limit = +req.query.limit || 12;
  const page = +req.query.page || 1;
  const offset = (page - 1) * limit;

  const filter = {};
  if (req.query.category && req.query.category !== "all") {
    filter.category = req.query.category;
  }
  if (req.query.level) {
    filter.level = req.query.level;
  }
  if (req.query.search) {
    filter.$or = [
      { title: { $regex: req.query.search, $options: "i" } },
      { description: { $regex: req.query.search, $options: "i" } },
      { category: { $regex: req.query.search, $options: "i" } },
    ];
  }

  const totalCourses = await Course.countDocuments(filter);
  const courses = await Course.find(filter, { __v: false })
    .sort({ createdAt: -1 })
    .limit(limit)
    .skip(offset);

  res.json({
    status: SUCCESS,
    data: {
      courses,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(totalCourses / limit),
        totalItems: totalCourses,
      },
    },
  });
});

const getCategories = asyncWrapper(async (req, res) => {
  const categories = await Course.distinct("category");
  res.json({ status: SUCCESS, data: { categories } });
});

const getCategoryCourses = asyncWrapper(async (req, res) => {
  const courses = await Course.find(
    { category: req.params.category },
    { __v: false },
  );
  res.json({ status: SUCCESS, data: { courses } });
});

const getCourse = asyncWrapper(async (req, res, next) => {
  const course = await Course.findById(req.params.courseId, { __v: false });
  if (!course) {
    return next(appError.create("Course not found", 404, FAIL));
  }
  res.json({ status: SUCCESS, data: { course } });
});

const addCourse = asyncWrapper(async (req, res) => {
  let imageUrl = req.body.image || "";
  if (req.file) {
    imageUrl = await uploadCourseImageToCloudinary(req.file.buffer);
  }

  let syllabus = req.body.syllabus || [];
  if (typeof syllabus === "string") {
    syllabus = syllabus
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }

  const newCourse = new Course({
    ...req.body,
    image: imageUrl,
    syllabus,
  });

  await newCourse.save();
  res.status(201).json({ status: SUCCESS, data: { course: newCourse } });
});

const updateCourse = asyncWrapper(async (req, res, next) => {
  const course = await Course.findById(req.params.courseId);
  if (!course) {
    return next(appError.create("Course not found", 404, FAIL));
  }

  const updates = { ...req.body };
  if (req.file) {
    updates.image = await uploadCourseImageToCloudinary(req.file.buffer);
  }
  if (typeof updates.syllabus === "string") {
    updates.syllabus = updates.syllabus
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }

  const updatedCourse = await Course.findByIdAndUpdate(
    req.params.courseId,
    { $set: updates },
    { new: true, runValidators: true },
  );

  res.json({ status: SUCCESS, data: { course: updatedCourse } });
});

const deleteCourse = asyncWrapper(async (req, res, next) => {
  const course = await Course.findByIdAndDelete(req.params.courseId);
  if (!course) {
    return next(appError.create("Course not found", 404, FAIL));
  }
  res.json({ status: SUCCESS, data: null });
});

export default {
  getAllCourses,
  getCategories,
  getCategoryCourses,
  getCourse,
  addCourse,
  updateCourse,
  deleteCourse,
};

const MODELS = ["gemini-3.5-flash-lite", "gemini-3.8-flash"];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const callGeminiJson = async (prompt, temperature = 0.4) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing in environment variables");
  }

  let lastError = "Gemini AI request failed";
  const host = ["generativelanguage", "googleapis", "com"].join(".");

  for (const model of MODELS) {
    // محاولتان لكل موديل في حال وجود ضغط لحظي (503 High Demand)
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const endpoint = `https://${host}/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature,
              responseMimeType: "application/json",
            },
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          lastError = `[${model}] ${data.error?.message || res.statusText}`;
          if (res.status === 503 && attempt === 1) {
            await sleep(1200); // انتظار 1.2 ثانية ثم إعادة المحاولة
            continue;
          }
          break; // الانتقال للموديل الاحتياطي
        }

        const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!rawText) {
          lastError = `[${model}] Empty response from Gemini AI`;
          break;
        }

        const cleanedText = rawText.replace(/```json|```/gi, "").trim();
        return JSON.parse(cleanedText);
      } catch (err) {
        lastError = `[${model}] ${err.message}`;
        if (attempt === 1) await sleep(1000);
      }
    }
  }

  throw new Error(lastError);
};

// 1. توليد امتحان اختيار من متعدد من منهج الكورس
export const generateCourseQuizWithAI = async (course, count = 5) => {
  const prompt = `You are a senior technical instructor. Generate a ${count}-question multiple-choice exam for this course:
Course Title: ${course.title}
Category: ${course.category || "Software Engineering"}
Level: ${course.level || "Intermediate"}
Description: ${course.description || course.title}
Syllabus: ${(course.syllabus || []).join(", ") || "Core concepts and architecture"}

Return ONLY a valid JSON array where every item has this exact structure:
{
  "question": "Technical question text?",
  "options": ["Option A", "Option B", "Option C", "Option D"],
  "correctAnswer": "Exact string matching one of the options",
  "explanation": "Concise 1-sentence explanation"
}`;

  const questions = await callGeminiJson(prompt, 0.4);
  if (!Array.isArray(questions) || questions.length === 0) {
    throw new Error("Invalid quiz format returned by AI");
  }
  return questions;
};

// 2. محاكاة مقابلة تقنية تفاعلية مثل micro1 (3 أسئلة متدرجة + تقييم نهائي)
export const conductMicro1InterviewTurn = async (course, history = []) => {
  const maxQuestions = 3;
  const answeredCount = history.filter((m) => m.role === "candidate").length;
  const isFinalEvaluation = answeredCount >= maxQuestions;

  const transcript = history
    .map(
      (m) =>
        `${m.role === "interviewer" ? "Interviewer" : "Candidate"}: ${m.content}`,
    )
    .join("\n");

  const prompt = isFinalEvaluation
    ? `You are a strict, fair Senior Technical Interviewer (like micro1 AI Interviewer) evaluating a candidate for the course: "${course.title}" (${course.level}).
Here is the full interview transcript:
${transcript}

Evaluate the candidate's technical depth, accuracy, and clarity across all ${maxQuestions} answers.
Return ONLY a valid JSON object with this exact structure:
{
  "completed": true,
  "score": 85,
  "feedback": "Detailed constructive feedback highlighting strengths and areas to improve",
  "questionEvaluations": [
    { "question": "...", "candidateAnswer": "...", "scoreOutOf10": 8, "comment": "..." }
  ]
}`
    : `You are a Senior Technical Interviewer (like micro1 AI Interviewer) conducting a live technical interview for the course: "${course.title}" (${course.level}).
Syllabus topics: ${(course.syllabus || []).join(", ")}.
Current conversation transcript:
${transcript || "(Interview just started)"}

${
  answeredCount === 0
    ? "Ask the FIRST practical, scenario-based technical interview question (not multiple choice; require a short architectural or coding explanation)."
    : "Briefly acknowledge the candidate's previous answer in 1 sentence, then ask the NEXT deeper follow-up technical question (Question " +
      (answeredCount + 1) +
      " of " +
      maxQuestions +
      ")."
}

Return ONLY a valid JSON object with this exact structure:
{
  "completed": false,
  "questionNumber": ${answeredCount + 1},
  "totalQuestions": ${maxQuestions},
  "interviewerMessage": "Your response and next technical question"
}`;

  return await callGeminiJson(prompt, 0.5);
};

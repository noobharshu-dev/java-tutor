import { z } from "zod";

const STUDENT_ID_REGEX = /^[a-zA-Z0-9._-]+$/;

export const AnswerRequestSchema = z.object({
  student_id: z
    .string()
    .trim()
    .min(1, "student_id is required")
    .max(100, "student_id must be at most 100 characters")
    .regex(STUDENT_ID_REGEX, "student_id contains invalid characters"),
  question_id: z
    .string()
    .trim()
    .min(1, "question_id is required")
    .max(100, "question_id must be at most 100 characters"),
  option_id: z
    .string()
    .trim()
    .min(1, "option_id is required")
    .max(20, "option_id must be at most 20 characters"),
  reasoning: z
    .string()
    .trim()
    .max(500, "reasoning must be at most 500 characters")
    .optional()
    .default(""),
});

export const SessionRequestSchema = z.object({
  student_id: z
    .string()
    .trim()
    .min(1, "student_id cannot be empty")
    .max(100, "student_id must be at most 100 characters")
    .regex(STUDENT_ID_REGEX, "student_id contains invalid characters")
    .optional(),
  name: z
    .string()
    .trim()
    .min(1, "name cannot be empty")
    .max(80, "name must be at most 80 characters")
    .optional(),
});

export type ValidatedAnswerRequest = z.infer<typeof AnswerRequestSchema>;
export type ValidatedSessionRequest = z.infer<typeof SessionRequestSchema>;

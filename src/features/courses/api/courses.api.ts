import { apiClient } from "@/api/client";
import { endpoints } from "@/api/endpoints";
import {
  EnrollmentResponseSchema,
  type IntegrationTokenResponse,
  IntegrationTokenSchema,
  OpenGradCoursesResponseSchema,
  WadhwaniCoursesResponseSchema,
  type WadhwaniSheetCourse,
  WadhwaniSheetResponseSchema,
} from "../schemas/courses.schemas";

// ==========================================
// Wadhwani API
// ==========================================

export const fetchWadhwaniToken =
  async (): Promise<IntegrationTokenResponse> => {
    // Fetches a sign-in token: asking again only gets another one.
    return apiClient.post(
      endpoints.integrations.wadhwani.token,
      {},
      IntegrationTokenSchema,
      { readsOnly: true },
    );
  };

export const fetchWadhwaniCourses = async (token: string) => {
  return apiClient.post(
    endpoints.integrations.wadhwani.courses,
    { "Client-Auth-Token": token },
    WadhwaniCoursesResponseSchema,
    { readsOnly: true },
  );
};

export const enrollWadhwaniUser = async (
  token: string,
  courseRootId: string,
) => {
  return apiClient.post(
    endpoints.integrations.wadhwani.enroll,
    { "Client-Auth-Token": token, course_root_id: courseRootId },
    EnrollmentResponseSchema,
  );
};

export const fetchWadhwaniSheetData = async (): Promise<
  WadhwaniSheetCourse[]
> => {
  const response = await fetch(endpoints.integrations.wadhwani.sheet);
  const data = await response.json();
  return WadhwaniSheetResponseSchema.parse(data);
};

// ==========================================
// OpenGrad API
// ==========================================

export const fetchOpenGradToken =
  async (): Promise<IntegrationTokenResponse> => {
    return apiClient.post(
      endpoints.integrations.openGrad.token,
      {},
      IntegrationTokenSchema,
      { readsOnly: true },
    );
  };

export const fetchOpenGradCourses = async (token: string) => {
  return apiClient.post(
    endpoints.integrations.openGrad.courses,
    { token },
    OpenGradCoursesResponseSchema,
    { readsOnly: true },
  );
};

export const enrollOpenGradUser = async (token: string, courseId: string) => {
  return apiClient.post(
    endpoints.integrations.openGrad.enroll,
    { token, course_id: courseId },
    EnrollmentResponseSchema,
  );
};

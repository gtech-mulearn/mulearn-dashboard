/*
 * Centralized API Endpoints
 *
 * 📍 src/api/endpoints.ts
 *
 * All Django URLs live here.
 * NO hardcoded URLs anywhere else in the app.
 */

export const endpoints = {
  // ============================================
  // Auth Endpoints
  // ============================================
  auth: {
    /** POST - Login with email/muid + password OR email/muid + OTP */
    login: "/api/v1/auth/user-authentication/",
    /** POST - Request OTP for login */
    requestOTP: "/api/v1/auth/request-otp/",
    /** POST - Get new access token using refresh token */
    refreshToken: "/api/v1/auth/get-access-token/",
    /** POST - Logout globally and invalidate refresh tokens */
    logout: "/api/v1/auth/logout/",
    /** POST - Verify OTP token */
    verifyToken: "/api/v1/auth/token-verification/",
    /** GET - Get Google OAuth2 redirect URL */
    signinWithGoogle: (redirectUri: string) =>
      `/api/v1/auth/signin-with-google/?redirect_uri=${redirectUri}`,
    /** GET - Google OAuth2 callback to exchange code for tokens */
    googleCallback: (code: string, redirectUri: string) =>
      `/api/v1/auth/google/login/callback/?code=${code}&redirect_uri=${redirectUri}`,
  },

  // ============================================
  // Password Reset Endpoints
  // ============================================
  password: {
    /** POST - Request password reset email */
    forgot: "/api/v1/dashboard/user/forgot-password/",
    /** POST - Reset password with token (token in URL) */
    reset: (token: string) => `/api/v1/dashboard/user/reset-password/${token}/`,
    /** POST - Verify reset token is valid */
    verifyResetToken: (token: string) =>
      `/api/v1/dashboard/user/reset-password/verify-token/${token}/`,
    /** POST - Change password (authenticated) */
    change: "/api/v1/dashboard/profile/change-password/",
  },

  // ============================================
  // Registration Endpoints
  // ============================================
  register: {
    /** POST - Create new user account */
    create: "/api/v1/register/",
    /** POST - Verify email doesn't exist */
    emailVerification: "/api/v1/register/email-verification/",
    /** POST {email} - Email a 6-digit code to a signup address */
    emailCode: "/api/v1/register/email-code/",
    /** POST {email, code} - Trade a signup code for an email_verification_token */
    emailCodeVerify: "/api/v1/register/email-code/verify/",
    /** POST - Validate Learning Circle user before registration */
    lcUserValidation: "/api/v1/register/lc/user-validation/",
    /** GET {url} - Discord's authorize URL with a signed state (auth) */
    connectDiscordStart: "/api/v1/register/connect-discord/start/",
    /** GET ?code=&state= - Link the Discord account Discord sent back (auth) */
    connectDiscord: "/api/v1/register/connect-discord/",
    /** GET - Detect user's country from IP */
    userCountry: "/api/v1/register/user-country/",
    /** GET - Detect user's state from IP */
    userState: "/api/v1/register/user-state/",
    /** GET - Detect user's zone from IP */
    userZone: "/api/v1/register/user-zone/",
  },

  // ============================================
  // Email Verification Endpoints
  // (mulearn-rs crates/email_verification/src/lib.rs)
  // ============================================
  emailVerification: {
    /** GET - {email, verified, verified_at, via, has_password} */
    status: "/api/v1/email-verification/status/",
    /** POST - Email a code to the current address */
    verifyRequest: "/api/v1/email-verification/verify/request/",
    /** POST {code} - Confirm the current address */
    verifyConfirm: "/api/v1/email-verification/verify/confirm/",
    /** POST {new_email, current_password?} - Start an email change (code goes to the new address) */
    changeRequest: "/api/v1/email-verification/change/request/",
    /** POST {code} - Finish an email change */
    changeConfirm: "/api/v1/email-verification/change/confirm/",
  },

  // ============================================
  // Onboarding - Organization Selection
  // ============================================
  onboarding: {
    /** GET - List of colleges */
    colleges: "/api/v1/register/colleges/",
    /** GET - List of departments */
    departments: "/api/v1/register/department/list/",
    /** GET - List of companies */
    companies: "/api/v1/register/company/list/",
    /** GET - List of roles */
    roles: "/api/v1/register/role/list/",
    /** GET - List of communities */
    communities: "/api/v1/register/community/list/",
    /** GET - List of areas of interest */
    areasOfInterest: "/api/v1/register/area-of-interest/list/",
    /** GET - Search locations */
    location: (query: string) => `/api/v1/register/location/?q=${query}`,
    /** POST - Select organization (college/company) after registration */
    selectOrganization: "/api/v1/dashboard/user/organization/",
    /** POST - Create new organization if not in list (use org_type: "Company" for companies) */
    createOrganization: "/api/v1/register/organization/create/",
    /** POST - Select learning domains/pathways */
    selectDomains: "/api/v1/register/select-domains/",
    /** POST - Select end goals */
    selectEndgoals: "/api/v1/register/select-endgoals/",
  },

  // ============================================
  // Onboarding - Location Cascading
  // ============================================
  location: {
    /** GET - List of countries */
    countries: "/api/v1/register/country/list/",
    /** POST - List of states (requires country) */
    states: "/api/v1/register/state/list/",
    /** POST - List of districts (requires state) */
    districts: "/api/v1/register/district/list/",
    /** POST - List of colleges in district */
    collegesInDistrict: "/api/v1/register/college/list/",
    /** POST - List of schools in district (requires district) */
    schools: "/api/v1/register/schools/list/",
  },

  // ============================================
  // Company Endpoints (Part A — Company System)
  // Base: /api/v1/dashboard/company/
  // ============================================
  company: {
    // ── §1 Registration & Onboarding ────────────────────────
    /** POST/PATCH - Submit (Public) or Update (Authenticated) company registration */
    register: "/api/v1/dashboard/company/register/",
    /** GET - Check company onboarding / verification status */
    status: "/api/v1/dashboard/company/status/",

    // ── §2 Company Profile & Admin Management ───────────────
    /** GET/PATCH - Full company profile for logged-in company user */
    profile: "/api/v1/dashboard/company/profile/",
    /** GET - Public company profile (🌐 Public) */
    publicProfile: (slug: string) =>
      `/api/v1/dashboard/company/profile/public/${slug}/`,
    /** GET - Active jobs for a verified company (🌐 Public) */
    publicJobsBySlug: (slug: string) =>
      `/api/v1/dashboard/company/profile/public/${slug}/jobs/`,
    /** POST - Invite a platform user as co-admin */
    adminLink: "/api/v1/dashboard/company/admin-link/",
    /** POST - Invitee accepts or declines a co-admin invitation */
    adminLinkRespond: (linkId: string) =>
      `/api/v1/dashboard/company/admin-link/${linkId}/respond/`,
    /** DELETE - Owner revokes an accepted co-admin (pending invites can't be cancelled) */
    adminLinkRemove: (linkId: string) =>
      `/api/v1/dashboard/company/admin-link/${linkId}/`,
    /** DELETE - Co-admin voluntarily leaves the company */
    adminLinkLeave: (linkId: string) =>
      `/api/v1/dashboard/company/admin-link/${linkId}/leave/`,
    /** GET - List all co-admins and invitations */
    adminLinkList: "/api/v1/dashboard/company/admin-link/list/",
    /** GET - The caller's pending co-admin invitations (BE-1) */
    adminLinkInvitations: "/api/v1/dashboard/company/admin-link/invitations/",
    /** POST - Company owner self-deactivation */
    deactivateSelf: "/api/v1/dashboard/company/deactivate/",
    /** POST - Platform admin deactivates a company */
    deactivateAdmin: (companyId: string) =>
      `/api/v1/dashboard/company/${companyId}/deactivate/`,
    /** POST - Platform admin reactivates a deactivated company */
    reactivateAdmin: (companyId: string) =>
      `/api/v1/dashboard/company/${companyId}/reactivate/`,

    // ── §3 Admin — Company Management ───────────────────────
    /** GET - Admin list of all companies with filters */
    list: "/api/v1/dashboard/company/list/",
    /** GET - Admin detail view for one company */
    detail: (companyId: string) => `/api/v1/dashboard/company/${companyId}/`,
    /** PATCH - Approve or reject a pending company */
    verify: (companyId: string) =>
      `/api/v1/dashboard/company/verify/${companyId}/`,

    // ── §4 Job Management ───────────────────────────────────
    /** POST - Create a new job */
    jobs: "/api/v1/dashboard/company/jobs/",
    /** GET - List company's own jobs */
    myJobs: "/api/v1/dashboard/company/jobs/",
    /** GET - Public catalogue of all active jobs across companies (🌐 Public) */
    jobsAll: "/api/v1/dashboard/company/jobs/all/",
    /** GET - Pending jobs queue for admin review */
    jobsPending: "/api/v1/dashboard/company/jobs/pending/",
    /** GET/PATCH/DELETE - Single job detail / Update / Soft-delete */
    jobDetail: (jobId: string) => `/api/v1/dashboard/company/jobs/${jobId}/`,
    /** POST - Admin approves a pending job */
    jobApprove: (jobId: string) =>
      `/api/v1/dashboard/company/jobs/${jobId}/approve/`,
    /** POST - Admin rejects a pending job */
    jobReject: (jobId: string) =>
      `/api/v1/dashboard/company/jobs/${jobId}/reject/`,
    /** POST - Admin requests changes on a pending job */
    jobRequestChanges: (jobId: string) =>
      `/api/v1/dashboard/company/jobs/${jobId}/request-changes/`,
    /** POST - Apply to an active job */
    applyJob: (jobId: string) =>
      `/api/v1/dashboard/company/jobs/${jobId}/apply/`,
    /** GET - List applicants for a job owned by the company */
    jobApplications: (jobId: string) =>
      `/api/v1/dashboard/company/jobs/${jobId}/applications/`,
    /** GET - List all jobs the current user has applied to */
    myApplications: "/api/v1/dashboard/company/applications/me/",
    /** PATCH - Company updates an application's status */
    applicationStatus: (appId: string) =>
      `/api/v1/dashboard/company/applications/${appId}/status/`,
    /** DELETE - Applicant withdraws their application */
    applicationWithdraw: (appId: string) =>
      `/api/v1/dashboard/company/applications/${appId}/withdraw/`,
    /** PATCH - Resubmit a rejected application */
    applicationResubmit: (appId: string) =>
      `/api/v1/dashboard/company/applications/${appId}/resubmit/`,

    // ── §5 Analytics & Engagement ───────────────────────────
    /** POST - Track view on a job (🌐 Public/Auth) */
    trackJobView: (jobId: string) =>
      `/api/v1/dashboard/company/jobs/${jobId}/view/`,
    /** GET - Per-job engagement metrics */
    jobAnalytics: (jobId: string) =>
      `/api/v1/dashboard/company/jobs/${jobId}/analytics/`,
    /** GET - Campus-level analytics */
    analyticsCampus: "/api/v1/dashboard/company/analytics/campus/",
    /** GET - Campus quarterly trend */
    analyticsCampusTrend: "/api/v1/dashboard/company/analytics/campus/trend/",
    /** GET - Analytics for gig-type jobs posted by the company */
    analyticsGigs: "/api/v1/dashboard/company/analytics/gigs/",
    /** GET - Company tasks analytics */
    analyticsTasks: "/api/v1/dashboard/company/analytics/tasks/",
    /** GET - Company home dashboard summary */
    homeSummary: "/api/v1/dashboard/company/home-summary/",

    // ── §6 Talent Pool & µLearner Discovery ─────────────────
    /** GET - Company's bookmarked learners */
    shortlist: "/api/v1/dashboard/company/mulearners/shortlist/",
    /** POST - Add learner to shortlist */
    shortlistAdd: "/api/v1/dashboard/company/mulearners/shortlist/",
    /** DELETE - Remove learner from shortlist */
    shortlistRemove: (userId: string) =>
      `/api/v1/dashboard/company/mulearners/shortlist/${userId}/`,
    /** GET - Talent directory of public muLearn users */
    mulearners: "/api/v1/dashboard/company/mulearners/",
    /** GET - Aggregated talent pool metrics & recommendations */
    talentPoolInsights: "/api/v1/dashboard/company/talent-pool/insights/",
    /** GET - Company Talent Pool Analytics */
    talentPoolAnalytics: "/api/v1/dashboard/company/talent-pool/analytics/",

    // ── §7 Company Tasks ────────────────────────────────────
    /** GET/POST - List company tasks / Create a company task */
    tasks: "/api/v1/dashboard/company/tasks/",
    /** GET/PUT/DELETE - Get / Update / Delete task detail */
    taskDetail: (taskId: string) =>
      `/api/v1/dashboard/company/tasks/${taskId}/`,
    /** GET/POST - List / Create company task templates */
    taskTemplates: "/api/v1/dashboard/company/tasks/templates/",
    /** DELETE - Delete a company task template */
    taskTemplateDetail: (templateId: string) =>
      `/api/v1/dashboard/company/tasks/templates/${templateId}/`,

    // ── §8 Feedback, Reviews & Impact ───────────────────────
    /** POST - Submit structured feedback (Company <-> Learner) */
    feedback: "/api/v1/dashboard/company/feedback/",
    /** GET - List received feedback */
    feedbackList: "/api/v1/dashboard/company/feedback/list/",
    /** GET - Company impact report */
    impactReport: "/api/v1/dashboard/company/impact-report/",
    /** PATCH - Toggle impact report public visibility */
    impactReportPublish: "/api/v1/dashboard/company/impact-report/publish/",

    // ── §9 Inter-Company Collaboration ──────────────────────
    /** GET/POST - List / Create collaboration proposals */
    collaborations: "/api/v1/dashboard/company/collaborations/",
    /** GET - Browse public/open collaboration proposals across all companies */
    collaborationsDiscover:
      "/api/v1/dashboard/company/collaborations/discover/",
    /** POST - Respond to collaboration invitation */
    /** GET - Collaboration invites for the caller's campus/IGs (BE-9) */
    collaborationsIncoming:
      "/api/v1/dashboard/company/collaborations/incoming/",
    collaborationRespond: (id: string) =>
      `/api/v1/dashboard/company/collaborations/${id}/respond/`,
    /** DELETE - Withdraw an open or pending collaboration */
    collaborationDetail: (id: string) =>
      `/api/v1/dashboard/company/collaborations/${id}/`,

    // ── §10 Interest Group (IG) Sponsorship & Requests ──────
    /** POST - Submit sponsorship proposal for an Interest Group */
    igSponsorship: (igId: string) =>
      `/api/v1/dashboard/company/ig-sponsorship/${igId}/`,
    /** PATCH - Admin review IG sponsorship proposal */
    /** GET - Admin queue of pending IG sponsorship requests (BE-3) */
    igSponsorshipPending: "/api/v1/dashboard/company/ig-sponsorship/pending/",
    igSponsorshipReview: (igId: string) =>
      `/api/v1/dashboard/company/ig-sponsorship/${igId}/review/`,
    /** GET - Sponsor performance metrics for sponsored IG */
    igSponsorshipMetrics: (igId: string) =>
      `/api/v1/dashboard/company/ig-sponsorship/${igId}/metrics/`,

    // ── §11 Company Event Templates ─────────────────────────
    /** GET/POST - List / Create reusable event templates */
    eventTemplates: "/api/v1/dashboard/company/events/templates/",
    /** DELETE - Delete event template */
    eventTemplateDetail: (templateId: string) =>
      `/api/v1/dashboard/company/events/templates/${templateId}/`,

    // ── §12 Company Mentor Integration ──────────────────────
    /** POST - Nominate a Company Mentor */
    mentorNominate: "/api/v1/dashboard/company/mentor/nominate/",
    /** POST - User applies to be mentor linked to company via code or self-apply */
    mentorApply: "/api/v1/dashboard/company/mentor/apply/",
    /** GET - List Company Mentor Nominations */
    mentorList: "/api/v1/dashboard/company/mentor/list/",

    // ── §13 Admin Summary ───────────────────────────────────
    /** GET - Admin Summary Dashboard */
    adminSummary: "/api/v1/dashboard/company/summary/",
  },

  // ============================================
  // Mentor Dashboard Endpoints
  // Base: /api/v1/dashboard/mentor/
  // ============================================
  mentor: {
    // ── §14 Registration ─────────────────────────────────────────────────────
    /** POST/PATCH - Submit or update a mentor application */
    register: "/api/v1/dashboard/mentor/register/",
    /** GET - Check mentor application status */
    status: "/api/v1/dashboard/mentor/status/",
    /** PATCH - Tier-specific verifier: approve or reject a mentor application */
    verify: (mentorId: string) =>
      `/api/v1/dashboard/mentor/verify/${mentorId}/`,

    // ── §15 Public Profile ───────────────────────────────────────────────────
    /** GET - Public profile of an approved mentor (auth required) */
    publicProfile: (mentorId: string) =>
      `/api/v1/dashboard/mentor/public/profile/${mentorId}/`,
    /** GET - Public availability of an approved mentor (auth required) */
    publicAvailability: (mentorId: string) =>
      `/api/v1/dashboard/mentor/public/availability/${mentorId}/`,

    // ── §16 Overview, Activity, Analytics, Profile ───────────────────────────
    /** GET - Mentor overview (scopes + metrics) */
    overview: "/api/v1/dashboard/mentor/overview/",
    /** GET - Merged timeline: sessions created + task submissions appraised */
    activity: "/api/v1/dashboard/mentor/activity/",
    /** GET - Personal analytics for the logged-in mentor */
    analyticsPersonal: "/api/v1/dashboard/mentor/analytics/personal/",
    /** GET - Profile completion percentage and missing fields */
    profileCompletion: "/api/v1/dashboard/mentor/profile/completion/",
    /** GET - Current persona of the authenticated user (Auth) */
    personaCurrent: "/api/v1/dashboard/mentor/persona/current/",
    /** GET/PATCH - Approved mentor's own full profile */
    profile: "/api/v1/dashboard/mentor/profile/",

    // ── §17 Admin Listing / Roster ───────────────────────────────────────────
    /** GET - Admin: paginated list of all mentor applications */
    list: "/api/v1/dashboard/mentor/list/",
    /** GET - Admin: full mentor roster (simplified list) */
    roster: "/api/v1/dashboard/mentor/roster/",
    /** GET - Admin: pending change requests from mentors */
    changeRequests: "/api/v1/dashboard/mentor/change-requests/",
    /** GET - Admin: single mentor application detail */
    detail: (mentorId: string) =>
      `/api/v1/dashboard/mentor/detail/${mentorId}/`,

    // ── §18 Admin Assignment ─────────────────────────────────────────────────
    /** POST - Bulk-assign users as mentors of one tier (Admin) */
    adminAssign: "/api/v1/dashboard/mentor/admin/assign/",
    /** DELETE - Revoke a user's mentor tier(s); ?mentor_tier= narrows to one */
    adminRevoke: (muid: string) =>
      `/api/v1/dashboard/mentor/admin/assign/${muid}/`,
    /** POST - Deactivate a mentor by user_mentor_id (Admin) */
    adminDeactivate: (userMentorId: string) =>
      `/api/v1/dashboard/mentor/admin/deactivate/${userMentorId}/`,
    /** GET - Deactivated mentors, UserMentor rows (Admin, BE-5) */
    adminDeactivated: "/api/v1/dashboard/mentor/admin/deactivated/",
    /** POST - Reactivate a mentor by user_mentor_id (Admin) */
    adminReactivate: (userMentorId: string) =>
      `/api/v1/dashboard/mentor/admin/reactivate/${userMentorId}/`,

    // ── §19 Scope Grants ─────────────────────────────────────────────────────
    /** GET - List a mentor's scope grants (Admin / owning Company user) */
    grants: (mentorId: string) =>
      `/api/v1/dashboard/mentor/${mentorId}/grants/`,
    /** DELETE - Revoke a single scope grant (Admin / owning Company user) */
    grantRevoke: (mentorId: string, grantId: string) =>
      `/api/v1/dashboard/mentor/${mentorId}/grants/${grantId}/`,

    // ── §20 Persona Switching ────────────────────────────────────────────────
    /** GET - Persona switching status (Mentor) */
    personaStatus: "/api/v1/dashboard/mentor/persona/status/",
    /** POST - Switch active persona (Mentor) */
    personaSwitch: "/api/v1/dashboard/mentor/persona/switch/",

    // ── §21 Company Affiliation Change ───────────────────────────────────────
    /** POST - Request a company affiliation change (pending admin approval) */
    changeCompany: "/api/v1/dashboard/mentor/change-company/",
    /**
     * GET/PATCH - Preferred IGs of one of the caller's APPROVED applications.
     * PATCH creates a PENDING change request for the tier's verifier; the
     * current IGs stay active until it is approved.
     */
    preferredIgs: (applicationId: string) =>
      `/api/v1/dashboard/mentor/${applicationId}/preferred-igs/`,

    // ── §22 Sessions ─────────────────────────────────────────────────────────
    /** POST - Create a mentorship session */
    sessionCreate: "/api/v1/dashboard/mentor/session/create/",
    /** GET - List sessions created by the logged-in mentor */
    sessionList: "/api/v1/dashboard/mentor/session/list/",
    /** GET - Single session detail */
    sessionDetail: (sessionId: string) =>
      `/api/v1/dashboard/mentor/session/list/${sessionId}/`,
    /** PATCH/DELETE - Update or soft-delete a session */
    sessionUpdate: (sessionId: string) =>
      `/api/v1/dashboard/mentor/session/update/${sessionId}/`,

    /** POST - Mark a session as complete */
    sessionComplete: (sessionId: string) =>
      `/api/v1/dashboard/mentor/session/complete/${sessionId}/`,

    // ── #15 GET  session/available/ ──────────────────────────────────────────
    /** GET - Learner: list SCHEDULED sessions for the user's IGs */
    sessionAvailable: "/api/v1/dashboard/mentor/session/available/",
    /** GET - Admin: list all non-deleted sessions */
    sessionAdminList: "/api/v1/dashboard/mentor/session/admin/list/",
    /** PATCH - Admin: approve or reject a PENDING_APPROVAL session */
    sessionAdminVerify: (sessionId: string) =>
      `/api/v1/dashboard/mentor/session/admin/verify/${sessionId}/`,

    // ── §23 Availability ─────────────────────────────────────────────────────
    /** GET/POST - Mentor's own availability slots */
    availabilitySlots: "/api/v1/dashboard/mentor/availability/",
    /** GET/PATCH/DELETE - Single availability slot */
    availabilitySlot: (slotId: string) =>
      `/api/v1/dashboard/mentor/availability/${slotId}/`,

    // ── §24 Participation ────────────────────────────────────────────────────
    /** POST - Join a SCHEDULED session as a learner */
    sessionJoin: (sessionId: string) =>
      `/api/v1/dashboard/mentor/session/participation/join/${sessionId}/`,
    /** POST - Add a participant to a session (Mentor owner) */
    sessionParticipantAdd: (sessionId: string) =>
      `/api/v1/dashboard/mentor/session/participant/add/${sessionId}/`,
    /** GET - Sessions the current user has joined (learner history) */
    sessionParticipantHistory:
      "/api/v1/dashboard/mentor/session/participant/history/",
    /** GET - List participants for a session */
    sessionParticipantList: (sessionId: string) =>
      `/api/v1/dashboard/mentor/session/participant/list/${sessionId}/`,
    /** PATCH - Mentor updates attendance/progress for one participant */
    sessionParticipantUpdate: (linkId: string) =>
      `/api/v1/dashboard/mentor/session/participant/update/${linkId}/`,
    /** PATCH - Participant submits feedback after attending a session */
    sessionParticipantFeedback: (sessionId: string) =>
      `/api/v1/dashboard/mentor/session/participant/feedback/${sessionId}/`,

    // ── §25 Student Requests ─────────────────────────────────────────────────
    /** POST - Submit a session request (Auth student) */
    studentSessionRequestCreate:
      "/api/v1/dashboard/mentor/session/student/request/",
    /** GET - Student's own session requests */
    studentSessionMyRequests:
      "/api/v1/dashboard/mentor/session/student/my-requests/",
    /** GET - Incoming session requests for Mentors */
    studentSessionIncomingRequests:
      "/api/v1/dashboard/mentor/session/student-requests/",
    /** PATCH - Verify/Approve a student request */
    studentSessionVerify: (sessionId: string) =>
      `/api/v1/dashboard/mentor/session/student-requests/${sessionId}/verify/`,

    // ── §26 Tasks ────────────────────────────────────────────────────────────
    /** GET - IGs where the mentor has an active assignment (for task creation) */
    tasksIgDropdown: "/api/v1/dashboard/mentor/tasks/ig-dropdown/",
    /** GET/POST - List mentor-submitted tasks or create a new task */
    tasks: "/api/v1/dashboard/mentor/tasks/",
    /** GET/PUT/DELETE - Single mentor task by ID */
    task: (taskId: string) => `/api/v1/dashboard/mentor/tasks/${taskId}/`,

    // ── §27 IG Opportunities ─────────────────────────────────────────────────
    /** GET - List IG opportunities for the logged-in mentor */
    opportunitiesList: "/api/v1/dashboard/mentor/opportunities/",
    /** POST - Create a new IG opportunity (Mentor, active, scoped) */
    opportunitiesCreate: "/api/v1/dashboard/mentor/opportunities/",
    /** GET - Single opportunity detail (Mentor managing) */
    opportunityDetail: (opportunityId: string) =>
      `/api/v1/dashboard/mentor/opportunities/${opportunityId}/`,
    /** PATCH - Update an opportunity (Mentor managing, active) */
    opportunityUpdate: (opportunityId: string) =>
      `/api/v1/dashboard/mentor/opportunities/${opportunityId}/`,
    /** DELETE - Delete an opportunity (Mentor managing) */
    opportunityDelete: (opportunityId: string) =>
      `/api/v1/dashboard/mentor/opportunities/${opportunityId}/`,
    /** POST - Publish an opportunity (Mentor managing, active) */
    opportunityPublish: (opportunityId: string) =>
      `/api/v1/dashboard/mentor/opportunities/${opportunityId}/publish/`,
    /** POST - Close an opportunity (Mentor managing, active) */
    opportunityClose: (opportunityId: string) =>
      `/api/v1/dashboard/mentor/opportunities/${opportunityId}/close/`,
    /** GET - Public catalogue of all open opportunities (public) */
    opportunitiesPublic: "/api/v1/dashboard/mentor/opportunities/public/",
  },

  // ============================================
  // Admin Task Review Endpoints
  // Base: /api/v1/dashboard/task/
  // ============================================
  adminTask: {
    // ── GET  task/list-task-type/ ─────────────────────────────────────────
    /** GET - List all available task types (used for the type dropdown) */
    taskTypeList: "/api/v1/dashboard/task/list-task-type/",
    // ── GET  task/level/ ──────────────────────────────────────────────────
    /** GET - List all task levels (used for the level dropdown) */
    taskLevelList: "/api/v1/dashboard/task/level/",
  },

  // ============================================
  // Public Endpoints
  // ============================================
  public: {
    /** GET - Public job listings (AllowAny) — use pagination.total for count */
    jobs: "/api/v1/public/jobs/",
    /** GET - Public interest group detail (AllowAny) */
    igDetail: (id: string) => `/api/v1/public/ig/${id}/`,
  },

  // ============================================
  // User Endpoints
  // ============================================
  user: {
    /** GET - Get current user info (lightweight) */
    info: "/api/v1/dashboard/user/info/",
    /** GET - Get full user profile */
    profile: "/api/v1/dashboard/profile/user-profile/",
    /** GET - Get public user profile */
    publicProfile: (muid: string) =>
      `/api/v1/dashboard/profile/user-profile/${muid}/`,
    /** GET/PUT - User preferences */
    preferences: "/api/v1/dashboard/user/preferences/",
    /** GET - User activity log */
    log: "/api/v1/dashboard/profile/user-log/",
    /** GET - Public user activity log */
    publicLog: (muid: string) => `/api/v1/dashboard/profile/user-log/${muid}/`,
    /** GET - User levels */
    levels: "/api/v1/dashboard/profile/get-user-levels/",
    /** GET - Public user levels */
    publicLevels: (muid: string) =>
      `/api/v1/dashboard/profile/get-user-levels/${muid}/`,
    /** PUT - Toggle profile public/private */
    shareProfile: "/api/v1/dashboard/profile/share-user-profile/",
    /** GET - User socials (current user) */
    socials: "/api/v1/dashboard/profile/socials/",
    /** GET - Public socials of another user by muid */
    publicSocials: (muid: string) =>
      `/api/v1/dashboard/profile/socials/${muid}/`,
    /** PUT - Update user socials */
    socialsEdit: "/api/v1/dashboard/profile/socials/edit/",
    /** PATCH - Update user's interest groups */
    interestGroups: "/api/v1/dashboard/profile/ig-edit/",
    /** PATCH - Update user's profile fields */
    updateProfile: "/api/v1/dashboard/profile/",
    /** POST - Update profile image */
    updateProfileImage: "/api/v1/dashboard/user/profile/update/",
    /** GET/POST/DELETE - User profile cover image (multipart field name: "cover") */
    coverPic: "/api/v1/dashboard/profile/cover-pic/",
    /** DELETE - Delete user account */
    delete: "/api/v1/dashboard/user/",
    /** GET - User badges (completed task titles tagged as TFP) */
    badges: (muid: string) => `/api/v1/dashboard/profile/badges/${muid}`,
  },

  // ============================================
  // Projects Endpoints
  // ============================================
  projects: {
    /** GET - List projects (query: muid, created_by, status, perPage, pageIndex, search) */
    list: "/api/v1/dashboard/projects/",
    /** POST - Create project (multipart: title, description, status, logo, images[], links_json, skill_ids_json) */
    create: "/api/v1/dashboard/projects/",
    detail: (id: string) => `/api/v1/dashboard/projects/${id}/`,
    update: (id: string) => `/api/v1/dashboard/projects/${id}/`,
    delete: (id: string) => `/api/v1/dashboard/projects/${id}/`,
    /** PATCH - Update status only */
    status: (id: string) => `/api/v1/dashboard/projects/${id}/status/`,
    members: (projectId: string) =>
      `/api/v1/dashboard/projects/${projectId}/members/`,
    member: (projectId: string, memberId: string) =>
      `/api/v1/dashboard/projects/${projectId}/members/${memberId}/`,
    vote: "/api/v1/dashboard/projects/vote/",
    voteById: (voteId: string) => `/api/v1/dashboard/projects/vote/${voteId}/`,
    comment: "/api/v1/dashboard/projects/comment/",
    commentById: (commentId: string) =>
      `/api/v1/dashboard/projects/comment/${commentId}/`,
  },

  // ============================================
  // Dashboard Endpoints
  // ============================================
  dashboard: {
    /** GET - Karma feed */
    karmaFeed: "/api/v1/dashboard/profile/karma-feed/",
    /** GET - Interest groups list */
    interestGroups: "/api/v1/dashboard/ig/list/",
    /** GET - Featured events (replaced Google Sheets) — use events.featured instead */
    events: "/api/v1/dashboard/events/featured/",
  },

  // ============================================
  // Events Endpoints
  // ============================================

  events: {
    base: "/api/v1/dashboard/events/",
    featured: "/api/v1/dashboard/events/featured/",
    public: {
      base: "/api/v1/public/events/",
      featured: "/api/v1/public/events/featured/",
    },
    manage: "/api/v1/dashboard/events/manage/",
    myInvites: "/api/v1/dashboard/events/my-invites/",
    admin: "/api/v1/dashboard/events/admin/",
    mentor: "/api/v1/dashboard/events/mentor/",
    ig: "/api/v1/dashboard/events/ig/",
    campus: "/api/v1/dashboard/events/campus/",
    campusIg: "/api/v1/dashboard/events/campus-ig/",
    company: "/api/v1/dashboard/events/company/",
    eventTypeScope: "/api/v1/dashboard/events/meta/event-type-scope/",
    meta: {
      organizerOptions: "/api/v1/dashboard/events/meta/organizer-options/",
      collaborationTargets:
        "/api/v1/dashboard/events/meta/collaboration-targets/",
      categories: "/api/v1/dashboard/events/meta/categories/",
    },
  },
  // ============================================
  // Campus Endpoints
  // ============================================
  campus: {
    /** GET - Currrent campus info */
    info: (campusId: string) => `/api/v1/dashboard/campus/${campusId}/`,
    /** GET - Campus weekly karma */
    weeklykarma: (campusId: string) =>
      `/api/v1/dashboard/campus/weekly-karma/${campusId}/`,

    // ── Campus Mentor & Sessions ─────────────────────────────────────────────
    /** POST - Nominate a student as a Campus Mentor (Campus Lead / Lead Enabler) */
    assignMentor: "/api/v1/dashboard/campus/assign-mentor/",

    /** GET - List campus sessions for the authenticated user's college */
    sessionsList: "/api/v1/dashboard/campus/sessions/list/",
  },

  // ============================================
  // Campus Manage Endpoints
  // ============================================
  campusManage: {
    // --- Campus Details ---
    /** GET - Authenticated Campus Lead/Enabler's campus details */
    details: "/api/v1/dashboard/campus/campus-details/",
    /** GET - Public campus details for a specific org */
    publicCampusDetail: (orgId: string) => `/api/v1/dashboard/campus/${orgId}/`,

    // --- Students & Leaderboard ---
    /** GET - Count of students in each MuLearn level */
    studentLevel: "/api/v1/dashboard/campus/student-level/",
    /** GET - Student levels for a specific org (public) */
    studentLevelByOrg: (orgId: string) =>
      `/api/v1/dashboard/campus/student-level/${orgId}/`,
    /** GET - Paginated student details (supports is_alumni filter) */
    studentDetails: "/api/v1/dashboard/campus/student-details/",
    /** GET - Download student details as CSV */
    studentDetailsCsv: "/api/v1/dashboard/campus/student-details/csv/",
    /** GET - Paginated student leaderboard for a specific campus */
    leaderboard: (orgId: string) =>
      `/api/v1/dashboard/campus/${orgId}/leaderboard/`,

    // --- Karma & Insights ---
    /** GET - Weekly karma insights for the authenticated campus */
    weeklyKarma: "/api/v1/dashboard/campus/weekly-karma/",
    /** GET - Weekly karma for a specific org (public) */
    weeklyKarmaByOrg: (orgId: string) =>
      `/api/v1/dashboard/campus/weekly-karma/${orgId}/`,
    /** GET - Karma distribution by cluster for a specific campus */
    karmaByCluster: (orgId: string) =>
      `/api/v1/dashboard/campus/${orgId}/karma-by-cluster/`,

    // --- Role Management & Execom ---
    /** GET - List Execom members | POST - Appoint a member to an Execom role */
    execom: "/api/v1/dashboard/campus/execom/",
    /** GET - List available Execom role titles */
    execomRoles: "/api/v1/dashboard/campus/execom/roles/",
    /** GET - Search Execom candidates (active non-alumni campus members) */
    execomSearch: "/api/v1/dashboard/campus/execom/search/",
    /** DELETE - Remove an Execom role from a member by role link ID */
    execomDelete: (memberId: string) =>
      `/api/v1/dashboard/campus/execom/${memberId}/`,
    /** POST - Transfer the Campus Lead role to another user by MUID */
    transferLeadRole: "/api/v1/dashboard/campus/transfer-lead-role/",
    /** POST - Transfer the Lead Enabler role to another user */
    transferEnablerRole: "/api/v1/dashboard/campus/transfer-enabler-role/",
    /** GET - List active IG codes | POST - Appoint a new IG Lead */
    transferIgRole: "/api/v1/dashboard/campus/transfer-ig-role/",

    // --- Event Management ---
    /** GET - Paginated campus events (supports status, scope, type, date filters) */
    events: "/api/v1/dashboard/campus/events/",
    /** GET - Ranked tag distribution across all campus events */
    eventsDistribution: "/api/v1/dashboard/campus/events/distribution/",

    // --- Other Utilities ---
    /** PATCH - Update a student's type/status within the campus org */
    changeStudentType: (memberId: string) =>
      `/api/v1/dashboard/campus/change-student-type/${memberId}/`,
    /** GET/POST - Campus IG chapters (authenticated user's campus) */
    igChapters: "/api/v1/dashboard/campus/ig-chapters/",
    /** PATCH/DELETE - Specific IG chapter management */
    igChapterDetail: (chapterId: string) =>
      `/api/v1/dashboard/campus/ig-chapters/${chapterId}/`,
    /** GET/PUT - Campus social links (authenticated user's info from token) */
    socialLinks: "/api/v1/dashboard/campus/social-links/",
    /** DELETE - Delete a specific social link record (requires bearer token) */
    socialLinkDetail: (linkId: string) =>
      `/api/v1/dashboard/campus/social-links/${linkId}/`,

    // --- Organization Link Verification ---
    /** GET - Paginated list of unverified organization link users (Admin / Campus Lead) */
    unverifiedOrgLinks: "/api/v1/dashboard/user/unverified-org-links/",
    /** PATCH - Update verification status of a specific organization link */
    updateOrgLinkVerification: (linkId: string) =>
      `/api/v1/dashboard/user/unverified-org-links/${linkId}/`,
  },

  // ============================================
  // Leaderboard Endpoints
  // ============================================
  leaderboard: {
    /** GET - Student leaderboard */
    students: "/api/v1/leaderboard/students/",
    /** GET - Monthly student leaderboard */
    studentsMonthly: "/api/v1/leaderboard/students-monthly/",
    /** GET - College leaderboard */
    college: "/api/v1/leaderboard/college/",
    /** GET - Monthly college leaderboard */
    collegeMonthly: "/api/v1/leaderboard/college-monthly/",
  },

  // ============================================
  // Calendar Endpoints
  // Base: /api/v1/dashboard/calendar/
  // Role/scope auto-detected from JWT; public data if unauthenticated
  // ============================================
  calendar: {
    /** GET - Unified dashboard calendar (events + sessions), role-scoped via JWT — query: month|year OR start_date+end_date, status */
    dashboard: "/api/v1/dashboard/calendar/events/",
  },

  // ============================================
  // Interest Groups Endpoints
  // ============================================
  interestGroups: {
    /** GET - List all interest groups (optional: order_by field name) */
    list: (orderBy?: string) =>
      orderBy
        ? `/api/v1/dashboard/ig/list/?order_by=${encodeURIComponent(orderBy)}`
        : "/api/v1/dashboard/ig/list/",
    /** GET - Interest group details by ID */
    detail: (id: string) => `/api/v1/dashboard/ig/get/${id}/`,

    /** GET — List IG creation requests (filter by status) */
    requestList: "/api/v1/dashboard/ig/request/",
    /** POST — Submit a new IG creation request */
    requestCreate: "/api/v1/dashboard/ig/request/",
    /** PATCH — Update IG request status (admin only, used by Issue #3) */
    requestUpdate: (pk: string) => `/api/v1/dashboard/ig/request/${pk}/`,
    /** DELETE — Cancel an active IG request */
    requestDelete: (pk: string) => `/api/v1/dashboard/ig/request/${pk}/`,
  },

  // ============================================
  // IG Lead Task Creation & Verification Endpoints
  // Base: /api/v1/dashboard/ig/
  // ============================================
  igTasks: {
    /** GET - List Interest Groups assigned to the caller as IG Lead */
    leadIgs: "/api/v1/dashboard/ig/?scope=lead",
    /** GET - List IG tasks scoped to caller's led Interest Group(s) */
    list: "/api/v1/dashboard/ig/tasks/",
    /** POST - Create a new IG task (starts inactive & pending verification) */
    create: "/api/v1/dashboard/ig/tasks/",
    /** GET - Get single IG task detail with review feedback */
    detail: (taskId: string) => `/api/v1/dashboard/ig/tasks/${taskId}/`,
    /** PATCH / PUT - Update and resubmit an IG task for verification */
    update: (taskId: string) => `/api/v1/dashboard/ig/tasks/${taskId}/`,
    /** DELETE - Soft-delete an unapproved IG task */
    delete: (taskId: string) => `/api/v1/dashboard/ig/tasks/${taskId}/`,
    /** GET - Paginated chronological SystemActionLog audit trail for a task */
    history: (taskId: string) =>
      `/api/v1/dashboard/ig/tasks/${taskId}/history/`,
  },

  // ============================================
  // Impact Projects Endpoints
  // Base: /api/v1/dashboard/ig/<ig_id>/impact-projects/
  // ============================================
  impactProjects: {
    /** GET - List impact projects for an IG | POST - Create one */
    list: (igId: string) => `/api/v1/dashboard/ig/${igId}/impact-projects/`,
    /** PATCH - Update | DELETE - Remove */
    detail: (igId: string, projectId: string) =>
      `/api/v1/dashboard/ig/${igId}/impact-projects/${projectId}/`,
    /** POST - Upload/replace project image (multipart, field: image) */
    image: (igId: string, projectId: string) =>
      `/api/v1/dashboard/ig/${igId}/impact-projects/${projectId}/image/`,
  },

  // ============================================
  // Community Partner Endpoints
  // GET/POST  /api/v1/dashboard/community-partner/
  // GET/PATCH/DELETE /api/v1/dashboard/community-partner/<partner_id>/
  // ============================================
  communityPartner: {
    /** GET - List community partners (optional: ?ig_id=<id>) | POST - Create */
    list: "/api/v1/dashboard/community-partner/",
    /** GET/PATCH/DELETE - Community partner by ID */
    detail: (id: string) => `/api/v1/dashboard/community-partner/${id}/`,
  },

  // ============================================
  // College Endpoints
  // ============================================
  college: {
    /** GET - List all colleges (paginated) */
    list: "/api/v1/dashboard/college/",
    /** PATCH - Edit college */
    edit: "/api/v1/dashboard/college/change-college/",
  },

  // ============================================
  // Achievements Endpoints
  // ============================================
  achievements: {
    /** GET - List user achievements */
    userAchievements: (muid: string) =>
      `/api/v1/dashboard/achievement/list/user/${muid}/`,
    /** POST - Issue VC and save URL */
    issueVC: "/api/v1/dashboard/achievement/issue-vc/",

    /** GET - List all achievements */
    list: "/api/v1/dashboard/achievement/list/",
    /** GET - List all achievements with has_achievement flag for a user */
    listByUser: (muid: string) =>
      `/api/v1/dashboard/achievement/list/?user_id=${muid}`,
    /** POST - Create new achievement */
    create: "/api/v1/dashboard/achievement/create/",
    /** PUT - Update achievement */
    update: (id: string) => `/api/v1/dashboard/achievement/update/${id}/`,
    /** DELETE - Delete achievement */
    delete: (id: string) => `/api/v1/dashboard/achievement/delete/${id}/`,

    /** GET - Rules */
    rules: "/api/v1/dashboard/achievement/rules/",
    createRule: "/api/v1/dashboard/achievement/rules/create/",
    updateRule: (ruleId: string) =>
      `/api/v1/dashboard/achievement/rules/${ruleId}/`,
    deactivateRule: (ruleId: string) =>
      `/api/v1/dashboard/achievement/rules/${ruleId}/deactivate/`,
    activateRule: (ruleId: string) =>
      `/api/v1/dashboard/achievement/rules/${ruleId}/activate/`,

    /** Simulation */
    simulate: (muid: string) =>
      `/api/v1/dashboard/achievement/simulate/${muid}/`,
    debug: (muid: string, achievementId: string) =>
      `/api/v1/dashboard/achievement/debug/${muid}/${achievementId}/`,

    /** Manual Issue / Revoke */
    manualIssue: "/api/v1/dashboard/achievement/manual-issue/",
    revoke: "/api/v1/dashboard/achievement/revoke/",

    /** Audit & Logs */
    auditLogs: (muid: string) => `/api/v1/dashboard/achievement/audit/${muid}/`,
    bulkIssue: "/api/v1/dashboard/achievement/bulk-issue/",
    bulkIssueTemplate: "/api/v1/dashboard/achievement/bulk-issue/template/",
    issuedLog: "/api/v1/dashboard/achievement/issued-log/",
    /** GET - List eligible achievements for current user */
    eligible: "/api/v1/dashboard/achievement/eligible/",
    /** GET - Check progress for all achievements */
    progress: "/api/v1/dashboard/achievement/progress/",
    /** POST - Claim a specific achievement */
    claim: (id: string) => `/api/v1/dashboard/achievement/claim/${id}/`,
    /** POST - Bulk claim achievements */
    bulkClaim: "/api/v1/dashboard/achievement/bulk-claim/",
  },

  // ============================================
  // QSeverse Integration Endpoints
  // ============================================
  qseverse: {
    /** POST - Issue Verifiable Credential */
    issueVC: "/api/v1/integrations/qseverse/issue-vc/",
    /** GET - Get connected DIDs for user */
    connectedUsers: (muid: string) =>
      `/api/v1/integrations/qseverse/connected-users/search?key=muid&value=${muid}`,
    /** GET - List QSeverse credential templates (used to autofill achievement creation) */
    getCredentials: "/api/v1/integrations/qseverse/qs-credentials/",
  },

  // ============================================
  // Learning Circle Endpoints
  // ============================================
  learningCircle: {
    // Circle Management
    /** GET - List all learning circles */
    list: "/api/v1/dashboard/learningcircle/list/",
    /** GET - Get circle details */
    info: (id: string) => `/api/v1/dashboard/learningcircle/info/${id}/`,
    /** POST - Create learning circle */
    create: "/api/v1/dashboard/learningcircle/create/",
    /** PUT - Edit learning circle */
    edit: (id: string) => `/api/v1/dashboard/learningcircle/edit/${id}/`,
    /** DELETE - Delete learning circle */
    delete: (id: string) => `/api/v1/dashboard/learningcircle/delete/${id}/`,
    /** GET - Get circle members */
    members: (id: string) => `/api/v1/dashboard/learningcircle/members/${id}/`,
    /** POST - Accept/reject pending member */
    membersAdd: (id: string) =>
      `/api/v1/dashboard/learningcircle/members/add/${id}/`,
    /** POST - Transfer lead role to a member */
    transferLead: (id: string) =>
      `/api/v1/dashboard/learningcircle/transfer-lead/${id}/`,
    /** POST - Request to join a circle */
    join: (id: string) => `/api/v1/dashboard/learningcircle/join/${id}/`,
    /** DELETE - Leave a circle (member only, not creator/lead) */
    leaveCircle: (id: string) =>
      `/api/v1/dashboard/learningcircle/leave/${id}/`,
    /** DELETE - Remove (kick) a member from a circle (lead/creator only) */
    removeMember: (id: string) =>
      `/api/v1/dashboard/learningcircle/members/remove/${id}/`,
    /** GET - User's own circles */
    userCircles: "/api/v1/dashboard/learningcircle/user-circles/",

    // Invite Management
    /** POST - Send an invite to a circle */
    invite: (id: string) => `/api/v1/dashboard/learningcircle/invite/${id}/`,
    /** GET - List sent invites for a circle */
    inviteSent: (id: string) =>
      `/api/v1/dashboard/learningcircle/invite/sent/${id}/`,
    /** GET/POST - Current user's pending invites */
    inviteStatus: "/api/v1/dashboard/learningcircle/invite/status/",
    /** GET/POST - Invite by link_id */
    inviteStatusByLink: (linkId: string) =>
      `/api/v1/dashboard/learningcircle/invite/status/${linkId}/`,

    // Meeting Management
    /** POST - Create meeting for circle */
    meetingCreate: (circleId: string) =>
      `/api/v1/dashboard/learningcircle/meeting/create/${circleId}/`,
    /** GET - List meetings for circle */
    meetingList: (circleId: string) =>
      `/api/v1/dashboard/learningcircle/meeting/list/${circleId}/`,
    /** GET - List all public meetings */
    meetingListPublic: "/api/v1/dashboard/learningcircle/meeting/list-public/",
    /** GET - List user's meetings */
    meetingListUser: "/api/v1/dashboard/learningcircle/meeting/list/",
    /** GET - Get meeting details */
    meetingInfo: (id: string) =>
      `/api/v1/dashboard/learningcircle/meeting/info/${id}/`,
    /** PUT - Edit meeting */
    meetingEdit: (id: string) =>
      `/api/v1/dashboard/learningcircle/meeting/edit/${id}/`,
    /** DELETE - Delete meeting */
    meetingDelete: (id: string) =>
      `/api/v1/dashboard/learningcircle/meeting/delete/${id}/`,

    // Meeting Participation
    /** POST - RSVP to meeting */
    meetingRsvp: (id: string) =>
      `/api/v1/dashboard/learningcircle/meeting/rsvp/${id}/`,
    /** POST - Join meeting with code */
    meetingJoin: (id: string) =>
      `/api/v1/dashboard/learningcircle/meeting/join/${id}/`,
    /** DELETE - Leave meeting */
    meetingLeave: (id: string) =>
      `/api/v1/dashboard/learningcircle/meeting/leave/${id}/`,

    // Meeting Reports
    /** POST/GET/DELETE - Attendee report */
    attendeeReport: (id: string) =>
      `/api/v1/dashboard/learningcircle/meeting/attendee-report/${id}/`,
    /** POST/GET/DELETE - Meeting report (organizer) */
    meetingReport: (id: string) =>
      `/api/v1/dashboard/learningcircle/meeting/report/${id}/`,
    /** GET - Export meeting attendees as CSV (owner/lead only) */
    meetingReportExport: (id: string) =>
      `/api/v1/dashboard/learningcircle/meeting/report/export/${id}/`,
  },

  // ============================================
  // MuJourney Endpoints
  // ============================================
  mujourney: {
    /** GET - Redesigned grouped task list (start_journey, become_expert, events) */
    taskList: "/api/v1/dashboard/task/list/",
    /** GET - Get public user journey by MUID */
    getPublicUserLevels: (muid: string) =>
      `/api/v1/dashboard/profile/get-user-levels/${muid}/`,
    /** GET - Get user level feed/history */
    userLevelFeed: "/api/v1/dashboard/profile/user-level-feed/",
  },

  // ============================================
  // Search Endpoints
  // ============================================
  search: {
    students: "/api/v1/dashboard/user/search/",
    mentors: "/api/v1/dashboard/user/search/",
    colleges: "/api/v1/dashboard/organisation/institutes/college/",
    schools: "/api/v1/dashboard/organisation/institutes/school/",
    /** GET - Search users by name/muid (query: search, perPage, pageIndex, sortBy) */
    users: "/api/v1/dashboard/user/search/",
  },

  // ============================================
  // Skill Endpoints
  // ============================================
  skills: {
    /** GET - Paginated skill list (query: search, perPage, pageIndex, sortBy, isAsc, activeOnly) → { skills, pagination } */
    list: "/api/v1/dashboard/skill/",
    /** POST - Create skill (admin only). Body: { name, code, description?, icon?, is_active? } */
    create: "/api/v1/dashboard/skill/create/",
  },

  // ============================================
  // URL Shortener Endpoints
  // ============================================
  urlShortener: {
    /** GET - List all short URLs */
    list: "/api/v1/url-shortener/list/",
    /** POST - Create new short URL */
    create: "/api/v1/url-shortener/create/",
    /** PUT - Edit short URL */
    edit: (id: string) => `/api/v1/url-shortener/edit/${id}/`,
    /** DELETE - Delete short URL */
    delete: (id: string) => `/api/v1/url-shortener/delete/${id}/`,
    /** GET - Get analytics for short URL */
    analytics: (id: string) => `/api/v1/url-shortener/get-analytics/${id}/`,
  },

  // ============================================
  // Admin Endpoints
  // ============================================
  admin: {
    features: {
      gritMeter: "/api/v1/dashboard/feature/grit-meter/",
      /** GET / POST (Admin) - Mobile app minimum + latest version per platform */
      appVersion: "/api/v1/dashboard/feature/app-version/",
    },
    errorLog: {
      /** GET - List all error log entries */
      list: "/api/v1/dashboard/error-log/",
      /** GET - Download log file by type (error, root, request), returns Blob */
      download: (type: string) => `/api/v1/dashboard/error-log/${type}/`,
      /** POST - Clear all logs of a given type */
      clear: (type: string) => `/api/v1/dashboard/error-log/clear/${type}/`,
      /** PATCH - Dismiss / delete a single log entry */
      dismiss: (id: string) => `/api/v1/dashboard/error-log/patch/${id}`,
    },
    dynamicType: {
      /** GET - List available roles for select dropdown */
      roles: "/api/v1/dashboard/dynamic-management/roles/",
      /** GET - List available types for select dropdown */
      types: "/api/v1/dashboard/dynamic-management/types/",

      // Dynamic Role-Type CRUD
      /** GET - List dynamic role-type mappings */
      dynamicRoles: "/api/v1/dashboard/dynamic-management/dynamic-role/",
      /** POST - Create a role-type mapping */
      createDynamicRole:
        "/api/v1/dashboard/dynamic-management/dynamic-role/create/",
      /** PATCH - Update a role-type mapping */
      updateDynamicRole: (id: string) =>
        `/api/v1/dashboard/dynamic-management/dynamic-role/update/${id}/`,
      /** DELETE - Delete a role-type mapping */
      deleteDynamicRole: (id: string) =>
        `/api/v1/dashboard/dynamic-management/dynamic-role/delete/${id}/`,

      // Dynamic User-Type CRUD
      /** GET - List dynamic user-type mappings */
      dynamicUsers: "/api/v1/dashboard/dynamic-management/dynamic-user/",
      /** POST - Create a user-type mapping */
      createDynamicUser:
        "/api/v1/dashboard/dynamic-management/dynamic-user/create/",
      /** PATCH - Update a user-type mapping */
      updateDynamicUser: (id: string) =>
        `/api/v1/dashboard/dynamic-management/dynamic-user/update/${id}/`,
      /** DELETE - Delete a user-type mapping */
      deleteDynamicUser: (id: string) =>
        `/api/v1/dashboard/dynamic-management/dynamic-user/delete/${id}/`,
    },
    karmaVoucher: {
      /** GET - List karma vouchers (paginated, sortable, searchable) */
      list: "/api/v1/dashboard/karma-voucher/",
      /** POST - Create a single karma voucher */
      create: "/api/v1/dashboard/karma-voucher/create/",
      /** PATCH - Update a karma voucher's task/karma */
      update: (id: string) => `/api/v1/dashboard/karma-voucher/update/${id}/`,
      /** DELETE - Delete a karma voucher */
      delete: (id: string) => `/api/v1/dashboard/karma-voucher/delete/${id}/`,
      /** GET - Export voucher log as CSV */
      exportCSV: "/api/v1/dashboard/karma-voucher/export/",
      /** POST - Bulk import vouchers via XLSX */
      import: "/api/v1/dashboard/karma-voucher/import/",
      /** GET - Download XLSX import template */
      template: "/api/v1/dashboard/karma-voucher/base-template/",
    },
    roleVerification: {
      /** GET - List unverified user-role links (paginated) */
      list: "/api/v1/dashboard/user/verification/",
      /** PATCH - Update verification status */
      update: (linkId: string) =>
        `/api/v1/dashboard/user/verification/${linkId}/`,
      /** DELETE - Delete a user-role link */
      delete: (linkId: string) =>
        `/api/v1/dashboard/user/verification/${linkId}/`,
      /** GET - Download CSV of unverified links */
      csv: "/api/v1/dashboard/user/verification/csv/",
    },

    tasks: {
      /** GET/POST - List tasks or Create task */
      base: "/api/v1/dashboard/task/",
      /** GET - List tasks pre-filtered to active: true (server-side, paginated correctly) */
      active: "/api/v1/dashboard/task/active/",
      /** GET - List tasks pre-filtered to active: false (server-side, paginated correctly) */
      inactive: "/api/v1/dashboard/task/inactive/",
      /** GET - Retrieve Task Public List */
      publicList: "/api/v1/dashboard/task/list/",
      /** GET/PUT/DELETE - Single task operations */
      detail: (taskId: string) => `/api/v1/dashboard/task/${taskId}/`,
      /** GET - List tasks awaiting admin review */
      pending: "/api/v1/dashboard/task/pending/",
      /** PATCH - Approve or reject a pending task */
      review: (taskId: string) => `/api/v1/dashboard/task/${taskId}/review/`,
      /** GET/POST/PUT/DELETE - Task Types CRUD */
      taskTypes: "/api/v1/dashboard/task/list-task-type/",
      taskTypeCreate: "/api/v1/dashboard/task/list-task-type/",
      taskTypeDetail: (id: string) => `/api/v1/dashboard/task/task-type/${id}/`,
      import: "/api/v1/dashboard/task/import/",
      template: "/api/v1/dashboard/task/base-template/",
      csv: "/api/v1/dashboard/task/csv/",
      levels: "/api/v1/dashboard/task/level/",
      igs: "/api/v1/dashboard/task/ig/",
      organizations: "/api/v1/dashboard/task/organization/",
      channels: "/api/v1/dashboard/task/channel/",
      types: "/api/v1/dashboard/task/task-types/",
      /** GET - Linkable events for the task "Event" picker (id, title, start_datetime) */
      events: "/api/v1/dashboard/events/meta/linkable-events/",
      skills: "/api/v1/dashboard/skill/dropdown/",
    },

    interestGroups: {
      /** GET - List all IGs (paginated) */
      list: "/api/v1/dashboard/ig/",

      /** POST - Create new IG */
      create: "/api/v1/dashboard/ig/",

      /** PUT - Full update IG */
      edit: (id: string) => `/api/v1/dashboard/ig/${id}/`,

      /** DELETE - Delete IG */
      delete: (id: string) => `/api/v1/dashboard/ig/${id}/`,

      /** GET - Get single IG detail */
      detail: (id: string) => `/api/v1/dashboard/ig/get/${id}/`,

      /** PATCH - Partial update (lead-editable) */
      partialUpdate: (id: string) => `/api/v1/dashboard/ig/get/${id}/`,

      /** GET - Download IGs as CSV */
      csv: "/api/v1/dashboard/ig/csv/",

      /** GET - List IG requests (paginated) */
      requestList: "/api/v1/dashboard/ig/request/",

      /** POST - Submit new IG request */
      requestSubmit: "/api/v1/dashboard/ig/request/",

      /** PATCH - Update IG request status */
      requestUpdate: (id: string) => `/api/v1/dashboard/ig/request/${id}/`,

      /** POST/DELETE - Upload/replace or remove an IG's cover image (multipart, field "image") */
      coverImage: (id: string) => `/api/v1/dashboard/ig/${id}/cover-image/`,

      /** POST/DELETE - Upload/replace or remove an IG's icon image (multipart, field "image") */
      iconImage: (id: string) => `/api/v1/dashboard/ig/${id}/icon-image/`,

      /** POST - Activate an IG (ADMIN, IG_LEAD) */
      activate: (id: string) => `/api/v1/dashboard/ig/${id}/activate/`,

      /** POST - Deactivate an IG (ADMIN, IG_LEAD) */
      deactivate: (id: string) => `/api/v1/dashboard/ig/${id}/deactivate/`,
    },
  },

  // ============================================
  // Manage Users Endpoints
  // ============================================
  manageUsers: {
    /** GET - List users (query: perPage, pageIndex, search, sortBy) */
    list: "/api/v1/dashboard/user/",
    /** GET - Export users CSV */
    csv: "/api/v1/dashboard/user/csv/",

    /** GET - Get user details by ID */
    detail: (id: string) => `/api/v1/dashboard/user/${id}/`,
    /** PATCH - Update user by ID */
    update: (id: string) => `/api/v1/dashboard/user/${id}/`,
    /** DELETE - Delete user by ID */
    delete: (id: string) => `/api/v1/dashboard/user/${id}/`,

    /** GET - List communities */
    communities: "/api/v1/register/community/list/",
    Company: "/api/v1/dashboard/organisation/institutes/Company/",
    /** GET - List roles */
    roles: "/api/v1/register/role/list/",
    userRoles: "/api/v1/dashboard/roles/user-role/",
    /** GET - List area of interest / interest groups */
    areasOfInterest: "/api/v1/register/area-of-interest/list/",
    /** POST - List colleges by district */
    collegesByDistrict: "/api/v1/register/college/list/",
    /** POST - List schools by district */
    schoolsByDistrict: "/api/v1/register/schools/list/",
    /** GET - Search locations */
    locationSearch: (param: string) =>
      `/api/v1/register/location/?q=${param || "india"}`,
  },
  // ============================================
  // Discord Moderation Endpoints
  // ============================================
  discordModeration: {
    /** GET - List karma activity logs (paginated, searchable) */
    taskList: "/api/v1/dashboard/discord-moderator/tasklist/",
    /** GET - Get pending peer/appraiser approval counts */
    pendingCounts: "/api/v1/dashboard/discord-moderator/pendingcounts/",
    /** GET - Get moderator leaderboard (paginated) */
    leaderboard: "/api/v1/dashboard/discord-moderator/leaderboard/",
  },

  // ============================================
  // College Levels Endpoints
  // ============================================
  collegeLevels: {
    /** GET - List of colleges (query: perPage, pageIndex, search, sortBy) */
    collegeList: "/api/v1/dashboard/college/",
  },

  // ============================================

  // Location Management Endpoints
  // ============================================
  countries: {
    // Admin
    list: "/api/v1/dashboard/location/countries/", // GET (paginated)
    create: "/api/v1/dashboard/location/countries/", // POST
    update: (countryId: string | number) =>
      `/api/v1/dashboard/location/countries/${countryId}/`, // PATCH
    delete: (countryId: string | number) =>
      `/api/v1/dashboard/location/countries/${countryId}/`, // DELETE

    // Public
    dropdownList: "/api/v1/dashboard/location/countries/list/", // GET (simple list)
  },

  // =========================
  // STATES
  // =========================
  states: {
    // Admin
    list: "/api/v1/dashboard/location/states/", // GET (paginated)
    create: "/api/v1/dashboard/location/states/", // POST
    update: (stateId: string | number) =>
      `/api/v1/dashboard/location/states/${stateId}/`, // PATCH
    delete: (stateId: string | number) =>
      `/api/v1/dashboard/location/states/${stateId}/`, // DELETE

    // Public
    dropdownList: "/api/v1/dashboard/location/states/list/", // GET (simple list)
  },

  // =========================
  // ZONES
  // =========================
  zones: {
    // Admin
    list: "/api/v1/dashboard/location/zones/", // GET (paginated)
    create: "/api/v1/dashboard/location/zones/", // POST
    update: (zoneId: string | number) =>
      `/api/v1/dashboard/location/zones/${zoneId}/`, // PATCH
    delete: (zoneId: string | number) =>
      `/api/v1/dashboard/location/zones/${zoneId}/`, // DELETE

    // Public
    dropdownList: "/api/v1/dashboard/location/zones/list/", // GET (simple list)
  },

  // =========================
  // DISTRICTS
  // =========================
  districts: {
    // Admin
    list: "/api/v1/dashboard/location/districts/", // GET (paginated)
    create: "/api/v1/dashboard/location/districts/", // POST
    update: (districtId: string | number) =>
      `/api/v1/dashboard/location/districts/${districtId}/`, // PATCH
    delete: (districtId: string | number) =>
      `/api/v1/dashboard/location/districts/${districtId}/`,
  }, // DELETE

  // Manage Roles Endpoints
  // ============================================
  manageRoles: {
    /** GET - List all roles (paginated) | POST - Create a new role */
    list: "/api/v1/dashboard/roles/",
    /**POST-Create a new role */
    create: "/api/v1/dashboard/roles/",
    /** PATCH - Update a role */
    update: (roleId: string) => `/api/v1/dashboard/roles/${roleId}/`,
    /** DELETE - Delete a role */
    delete: (roleId: string) => `/api/v1/dashboard/roles/${roleId}/`,
    /** GET - Download roles CSV */
    csv: "/api/v1/dashboard/roles/csv/",
    /** GET - Search users with a specific role */
    userRoleSearch: (roleId: string) =>
      `/api/v1/dashboard/roles/user-role/${roleId}/`,
    /** POST - Assign role to single user | DELETE - Remove role from single user */
    userRole: "/api/v1/dashboard/roles/user-role/",
    /** GET - List users with role | PUT - List users without role | POST - Bulk assign | PATCH - Bulk remove */
    bulkAssign: (roleId: string) =>
      `/api/v1/dashboard/roles/bulk-assign/${roleId}/`,
    /** GET - Download Excel template */
    baseTemplate: "/api/v1/dashboard/roles/base-template/",
    /** POST - Bulk assign from Excel upload */
    bulkAssignExcel: "/api/v1/dashboard/roles/bulk-assign-excel/",
  },

  // ============================================
  // Access Control (role editor, Rust only)
  // Contract: mulearn-rs docs/architecture/roles-editor-api.md
  // Reads need access.view, writes access.edit; me needs only a login.
  // ============================================
  access: {
    /** GET - Permissions, bundles, scope rules, scope kinds, role kinds */
    catalogue: "/api/v1/dashboard/access/catalogue/",
    /** GET - Every role | POST - Create an access role */
    roles: "/api/v1/dashboard/access/roles/",
    /** GET - Role, grants, allowed rules | PATCH - Rename | DELETE - Delete */
    role: (roleId: string) => `/api/v1/dashboard/access/roles/${roleId}/`,
    /** POST - What a new grant set would change (writes nothing) */
    grantsPreview: (roleId: string) =>
      `/api/v1/dashboard/access/roles/${roleId}/grants/preview/`,
    /** PUT - Replace the role's grants */
    grants: (roleId: string) =>
      `/api/v1/dashboard/access/roles/${roleId}/grants/`,
    /** GET - Held links (paged) | POST - Give the role */
    rolePeople: (roleId: string) =>
      `/api/v1/dashboard/access/roles/${roleId}/people/`,
    /** DELETE - Take the role back (revokes the link) */
    roleLink: (roleId: string, linkId: string) =>
      `/api/v1/dashboard/access/roles/${roleId}/people/${linkId}/`,
    /** GET - A person's links, direct grants and effective access */
    person: (userId: string) => `/api/v1/dashboard/access/people/${userId}/`,
    /** POST - Give a permission directly */
    personGrants: (userId: string) =>
      `/api/v1/dashboard/access/people/${userId}/grants/`,
    /** DELETE - Take a direct grant back */
    personGrant: (userId: string, grantId: string) =>
      `/api/v1/dashboard/access/people/${userId}/grants/${grantId}/`,
    /** GET - Roles and direct grants that give one permission */
    permission: (name: string) =>
      `/api/v1/dashboard/access/permissions/${encodeURIComponent(name)}/`,
    /** GET - Can a person do this (?user=&permission=&ig=) */
    check: "/api/v1/dashboard/access/check/",
    /** GET - Audit entries, newest first (?role=&user=&action=, paged) */
    audit: "/api/v1/dashboard/access/audit/",
    /** POST - Reverse one audit entry */
    undo: (entryId: string) =>
      `/api/v1/dashboard/access/audit/${entryId}/undo/`,
    /** GET - The caller's own permissions and where they hold them */
    me: "/api/v1/me/access",
  },

  // ============================================
  // Career Lab Endpoints
  // ============================================
  careerLab: {
    hiring: {
      /** GET - List hiring postings (paginated, filterable) | POST - Create */
      list: "/api/v1/dashboard/career-lab/hiring/",
      create: "/api/v1/dashboard/career-lab/hiring/",
      /** GET/PUT/DELETE - Retrieve, update, delete a hiring posting */
      detail: (id: string) => `/api/v1/dashboard/career-lab/hiring/${id}/`,
      update: (id: string) => `/api/v1/dashboard/career-lab/hiring/${id}/`,
      delete: (id: string) => `/api/v1/dashboard/career-lab/hiring/${id}/`,
      /** GET - Download hiring postings as CSV */
      csvExport: "/api/v1/dashboard/career-lab/hiring/csv/",
      /** POST - Bulk import hiring postings from CSV (multipart, field "file") */
      csvImport: "/api/v1/dashboard/career-lab/hiring/csv/",
    },
  },

  // channels
  channels: {
    List: "/api/v1/dashboard/channels/",
    Create: "/api/v1/dashboard/channels/",
    update: (channel_id: string | number) =>
      `/api/v1/dashboard/channels/${channel_id}/`,
    delete: (channel_id: string | number) =>
      `/api/v1/dashboard/channels/${channel_id}/`,
  },

  // ============================================
  // District Dashboard Endpoints
  // ============================================
  district: {
    // --- District Overview ---
    /** GET - District details (zone, lead, karma, members) */
    details: "/api/v1/dashboard/district/district-details/",

    /** GET - Top 3 campuses in district by karma */
    topCampus: "/api/v1/dashboard/district/top-campus/",

    /** GET - Student level distribution across district */
    studentLevel: "/api/v1/dashboard/district/student-level/",

    // --- Students ---
    /** GET - Paginated student details (supports search, sort, pagination) */
    studentDetails: "/api/v1/dashboard/district/student-details/",

    /** GET - Download all student details as CSV */
    studentDetailsCsv: "/api/v1/dashboard/district/student-details/csv/",

    // --- Colleges ---
    /** GET - Paginated college details in district */
    collegeDetails: "/api/v1/dashboard/district/college-details/",

    /** GET - Download all college details as CSV */
    collegeDetailsCsv: "/api/v1/dashboard/district/college-details/csv/",
  },

  zonal: {
    details: "/api/v1/dashboard/zonal/zonal-details/",
    topDistrict: "/api/v1/dashboard/zonal/top-districts/",
    studentLevel: "/api/v1/dashboard/zonal/student-level/",
    studentList: "/api/v1/dashboard/zonal/student-details/",
    studentCsv: "/api/v1/dashboard/zonal/student-details/csv/",
    collegeList: "/api/v1/dashboard/zonal/college-details/",
    collegeCsv: "/api/v1/dashboard/zonal/college-details/csv/",
  },
  // ============================================
  // Learner Dashboard Endpoints
  // ============================================
  learner: {
    /** GET - Learner dashboard summary (stats, next meeting, quick action counts) */
    homeSummary: "/api/v1/dashboard/home/learner/summary/",
    /** GET - Standalone streak data */
    streak: "/api/v1/dashboard/home/learner/streak/",
  },

  // ============================================
  // Campus Dashboard Endpoints
  // ============================================
  campusDashboard: {
    /** GET - Single-call campus home summary */
    homeSummary: "/api/v1/dashboard/campus/home-summary/",
    /** GET - Standalone member funnel */
    memberFunnel: "/api/v1/dashboard/campus/member-funnel/",
    /** GET - Standalone circle health */
    circleHealth: "/api/v1/dashboard/campus/circle-health/",
    /** GET - Standalone recent activity feed */
    recentActivity: "/api/v1/dashboard/campus/recent-activity/",
  },

  // ============================================
  // Organization (Institutes) Endpoints
  // org_type is a PATH SEGMENT (e.g. /college/, /company/, /community/, /school/)
  // matching the established pattern in search.colleges / search.schools
  // ============================================
  organizations: {
    /** GET - List organizations by type (path segment: college|company|community|school) */
    listByType: (orgType: string) =>
      `/api/v1/dashboard/organisation/institutes/${orgType.toLowerCase()}/`,
    /** GET - Get organization details by ID */
    detail: (id: string) =>
      `/api/v1/dashboard/organisation/institutes/info/${id}/`,
    /** POST - Create new organization */
    create: "/api/v1/dashboard/organisation/institutes/create/",
    /** PUT - Edit organization by code */
    edit: (code: string) =>
      `/api/v1/dashboard/organisation/institutes/edit/${code}/`,
    /** DELETE - Delete organization by code */
    delete: (code: string) =>
      `/api/v1/dashboard/organisation/institutes/delete/${code}/`,
    /** GET - Export organizations as CSV by org_type */
    csv: (orgType: string) =>
      `/api/v1/dashboard/organisation/institutes/${orgType.toLowerCase()}/csv/`,
    /** GET - List affiliations for dropdown */
    affiliationList: "/api/v1/dashboard/organisation/affiliation/list/",
  },
  // ============================================
  // Affiliation CRUD Endpoints (Set B — dedicated module)
  // ============================================
  affiliation: {
    /** GET - Paginated list with metadata (organization_count, created_by, etc.) */
    list: "/api/v1/dashboard/affiliation/",
    /** POST - Create a new affiliation */
    create: "/api/v1/dashboard/affiliation/",
    /** PUT - Update affiliation by UUID */
    update: (id: string) => `/api/v1/dashboard/affiliation/${id}/`,
    /** DELETE - Delete affiliation by UUID */
    delete: (id: string) => `/api/v1/dashboard/affiliation/${id}/`,
  },

  intern: {
    overviewStatus: "/api/v1/dashboard/intern/overview/status/",
    overviewActivity: "/api/v1/dashboard/intern/overview/activity/",
    topLeaderboard: "/api/v1/dashboard/intern/overview/leaderboard/top/",
    timesheets: "/api/v1/dashboard/intern/timesheets/",
    timesheetsPrefill: "/api/v1/dashboard/intern/timesheets/prefill/",
    timesheetDetail: (id: string) =>
      `/api/v1/dashboard/intern/timesheets/${id}/`,
    timesheetToday: "/api/v1/dashboard/intern/timesheets/today/",
    timesheetHistory: "/api/v1/dashboard/intern/timesheets/history/",
    monthlyReviews: "/api/v1/dashboard/intern/monthly-reviews/",
    monthlyReviewsPrefill: "/api/v1/dashboard/intern/monthly-reviews/prefill/",
    monthlyReviewDetail: (id: string) =>
      `/api/v1/dashboard/intern/monthly-reviews/${id}/`,
    monthlyReviewCurrent: "/api/v1/dashboard/intern/monthly-reviews/current/",
    monthlyReviewHistory: "/api/v1/dashboard/intern/monthly-reviews/history/",
    tasksMine: "/api/v1/dashboard/intern/tasks/mine/",
    taskDetail: (id: string) => `/api/v1/dashboard/intern/tasks/${id}/detail/`,
    taskSubmit: (id: string) => `/api/v1/dashboard/intern/tasks/${id}/`,
    leave: "/api/v1/dashboard/intern/leave/",
    leaveDetail: (id: string) => `/api/v1/dashboard/intern/leave/${id}/`,
    leaveHistory: "/api/v1/dashboard/intern/leave/history/",
    leaveBalance: "/api/v1/dashboard/intern/leave/balance/",
    leaderboard: "/api/v1/dashboard/intern/leaderboard/",
    leaderboardMe: "/api/v1/dashboard/intern/leaderboard/me/",
    /** GET - Active teams `{id,name,code}` for dropdowns (Intern, Admin) */
    teams: "/api/v1/dashboard/intern/teams/",
    /** GET - Caller's team + members (paginated) */
    teamMembers: "/api/v1/dashboard/intern/team/members/",
  },
  manageInterns: {
    interns: "/api/v1/dashboard/manage-interns/interns/",
    /** GET / PATCH / DELETE by user id */
    internDetail: (userId: string) =>
      `/api/v1/dashboard/manage-interns/interns/${userId}/`,
    reassign: "/api/v1/dashboard/manage-interns/interns/reassign/",
    teams: "/api/v1/dashboard/manage-interns/teams/",
    teamDetail: (id: string) => `/api/v1/dashboard/manage-interns/teams/${id}/`,
    teamActivate: (id: string) =>
      `/api/v1/dashboard/manage-interns/teams/${id}/activate/`,
    status: "/api/v1/dashboard/manage-interns/status/",
    export: "/api/v1/dashboard/manage-interns/interns/export/",
    tasks: "/api/v1/dashboard/manage-interns/tasks/",
    taskDetail: (id: string) => `/api/v1/dashboard/manage-interns/tasks/${id}/`,
    tasksByIntern: (muid: string) =>
      `/api/v1/dashboard/manage-interns/tasks/by-intern/${muid}/`,
    taskVerify: (id: string) =>
      `/api/v1/dashboard/manage-interns/tasks/${id}/verify/`,
    /** POST `{ note }` - Return a submitted task to the intern */
    taskSendBack: (id: string) =>
      `/api/v1/dashboard/manage-interns/tasks/${id}/send-back/`,
    /** GET - Complexity questionnaire (Admin, Intern Lead, Appraiser) */
    taskQuestionnaire: "/api/v1/dashboard/manage-interns/tasks/questionnaire/",
    /** GET - Appraisal queue (Appraiser, Admin) */
    appraisal: "/api/v1/dashboard/manage-interns/appraisal/",
    appraisalApprove: (taskId: string) =>
      `/api/v1/dashboard/manage-interns/appraisal/${taskId}/approve/`,
    appraisalReturn: (taskId: string) =>
      `/api/v1/dashboard/manage-interns/appraisal/${taskId}/return/`,
    /** POST - Admin only */
    appraisalRevert: (taskId: string) =>
      `/api/v1/dashboard/manage-interns/appraisal/${taskId}/revert/`,
    appraisalBulkApprove:
      "/api/v1/dashboard/manage-interns/appraisal/bulk-approve/",
    appraisalLeadReport:
      "/api/v1/dashboard/manage-interns/appraisal/lead-report/",
    appraisalOverdueCount:
      "/api/v1/dashboard/manage-interns/appraisal/overdue-count/",
    leave: "/api/v1/dashboard/manage-interns/leave/",
    leaveDetail: (id: string) =>
      `/api/v1/dashboard/manage-interns/leave/${id}/`,
    leaveReview: (id: string) =>
      `/api/v1/dashboard/manage-interns/leave/${id}/review/`,
    timesheetsReview: "/api/v1/dashboard/manage-interns/reviews/timesheets/",
    /** PATCH - Save a review note `{ review_note }` */
    timesheetReview: (id: string) =>
      `/api/v1/dashboard/manage-interns/reviews/timesheets/${id}/review/`,
    missingTimesheets:
      "/api/v1/dashboard/manage-interns/reviews/timesheets/missing/",
    missingTimesheetsExport:
      "/api/v1/dashboard/manage-interns/reviews/timesheets/missing/export/",
    missingMonthlyReviews:
      "/api/v1/dashboard/manage-interns/reviews/monthly/missing/",
    missingMonthlyReviewsExport:
      "/api/v1/dashboard/manage-interns/reviews/monthly/missing/export/",
    monthlyReviews: "/api/v1/dashboard/manage-interns/reviews/monthly/",
    monthlyReviewDetail: (id: string) =>
      `/api/v1/dashboard/manage-interns/reviews/monthly/${id}/review/`,
    importTemplate: "/api/v1/dashboard/manage-interns/interns/import/template/",
    bulkImport: "/api/v1/dashboard/manage-interns/interns/import/",
  },

  // ============================================
  // Weekly Twitches — Media Content Endpoints
  // Base: /api/v1/dashboard/media-content/
  // ============================================
  weeklyTwitches: {
    officeHours: {
      /** GET - List Office Hours sessions (public) */
      list: "/api/v1/dashboard/media-content/office-hours/",
      /** GET - Single Office Hours session (public) */
      detail: (id: string) =>
        `/api/v1/dashboard/media-content/office-hours/${id}/`,
      /** POST - Create Office Hours session (admin) */
      create: "/api/v1/dashboard/media-content/office-hours/",
      /** PATCH - Update Office Hours session (admin) */
      update: (id: string) =>
        `/api/v1/dashboard/media-content/office-hours/${id}/`,
      /** DELETE - Soft-delete Office Hours session (admin) */
      delete: (id: string) =>
        `/api/v1/dashboard/media-content/office-hours/${id}/`,
    },
    saltMangoTree: {
      /** GET - List Salt Mango Tree episodes (public) */
      list: "/api/v1/dashboard/media-content/salt-mango-tree/",
      /** GET - Single SMT episode (public) */
      detail: (id: string) =>
        `/api/v1/dashboard/media-content/salt-mango-tree/${id}/`,
      /** POST - Create SMT episode (admin) */
      create: "/api/v1/dashboard/media-content/salt-mango-tree/",
      /** PATCH - Update SMT episode (admin) */
      update: (id: string) =>
        `/api/v1/dashboard/media-content/salt-mango-tree/${id}/`,
      /** DELETE - Soft-delete SMT episode (admin) */
      delete: (id: string) =>
        `/api/v1/dashboard/media-content/salt-mango-tree/${id}/`,
    },
    inspirationStation: {
      /** GET - List Inspiration Station episodes (public) */
      list: "/api/v1/dashboard/media-content/inspiration-station/",
      /** GET - Single Inspiration Station episode (public) */
      detail: (id: string) =>
        `/api/v1/dashboard/media-content/inspiration-station/${id}/`,
      /** POST - Create Inspiration Station episode (admin) */
      create: "/api/v1/dashboard/media-content/inspiration-station/",
      /** PATCH - Update Inspiration Station episode (admin) */
      update: (id: string) =>
        `/api/v1/dashboard/media-content/inspiration-station/${id}/`,
      /** DELETE - Soft-delete Inspiration Station episode (admin) */
      delete: (id: string) =>
        `/api/v1/dashboard/media-content/inspiration-station/${id}/`,
    },
    grabYourSuperpowers: {
      /** GET - List GYS sessions (public) */
      list: "/api/v1/dashboard/media-content/grab-your-superpowers/",
      /** GET - Single GYS session (public) */
      detail: (id: string) =>
        `/api/v1/dashboard/media-content/grab-your-superpowers/${id}/`,
      /** POST - Create GYS session (admin) */
      create: "/api/v1/dashboard/media-content/grab-your-superpowers/",
      /** PATCH - Update GYS session (admin) */
      update: (id: string) =>
        `/api/v1/dashboard/media-content/grab-your-superpowers/${id}/`,
      /** DELETE - Soft-delete GYS session (admin) */
      delete: (id: string) =>
        `/api/v1/dashboard/media-content/grab-your-superpowers/${id}/`,
    },
  },

  // ============================================
  // Notifications
  // ============================================
  /** Mobile push notifications (backend docs/push-notifications.md). Admins. */
  push: {
    /** GET / PATCH - kill switch, caps, rate, rules, per-type push switches */
    adminConfig: "/api/v1/push/admin/config/",
    /** GET list / POST create (draft or scheduled) */
    adminCampaigns: "/api/v1/push/admin/campaigns/",
    /** POST - send now | cancel */
    adminCampaignAction: (id: string, action: "send" | "cancel") =>
      `/api/v1/push/admin/campaigns/${id}/${action}/`,
    /** POST - push to the admin's own devices */
    adminTest: "/api/v1/push/admin/test/",
    /** GET - sent / skipped / opened by source and rule */
    adminStats: "/api/v1/push/admin/stats/",
    /** GET ?type=&search= - audience options for capability-granted push users */
    adminAudienceOptions: "/api/v1/push/admin/audience-options/",
  },
  notifications: {
    /** GET - Activity log of announcement and push changes (Admin, Fellow, Associate) */
    activityLog: "/api/v1/notification/activity-log/",
    /** DELETE - Delete all personal notifications for the authenticated user */
    deleteAll: "/api/v1/notification/delete/all/",

    // ── New unified feed API ─────────────────────────────────────────────────
    /** GET - Unified notification feed (personal + broadcast) */
    feed: "/api/v1/notification/",
    /** GET - Unread count for authenticated user */
    unreadCount: "/api/v1/notification/unread-count/",
    /** PATCH - Mark a single notification as read */
    markOneRead: (id: string) => `/api/v1/notification/${id}/read/`,
    /** PATCH - Mark specific notifications as read */
    markManyRead: "/api/v1/notification/read/",
    /** PATCH - Mark all notifications as read */
    markAllRead: "/api/v1/notification/read-all/",
    /** DELETE - Soft-delete one notification (new unified path) */
    deleteNotification: (id: string) => `/api/v1/notification/${id}/`,

    // ── Admin dispatch (new API) ─────────────────────────────────────────────
    /** POST - Admin: dispatch a free-text announcement to every active user */
    adminBroadcast: "/api/v1/notification/admin/broadcast/",

    // ── Admin broadcast management ───────────────────────────────────────────
    broadcast: {
      /** GET - Admin: list all broadcasts */
      listAll: "/api/v1/notification/broadcast/list/all/",
      /** POST - Admin: create global broadcast */
      create: "/api/v1/notification/broadcast/create/",
      /** PATCH - Admin: partial update broadcast */
      update: (id: string) => `/api/v1/notification/broadcast/update/id/${id}/`,
      /** DELETE - Admin: delete single broadcast */
      deleteOne: (id: string) =>
        `/api/v1/notification/broadcast/delete/id/${id}/`,
      /** DELETE - Admin: delete all broadcasts */
      deleteAll: "/api/v1/notification/broadcast/delete/all/",
    },
  },

  // ============================================
  // Organization — Transfer, Departments, Verification
  // ============================================
  organization: {
    // TRANSFER (Simple)
    /** POST - Transfer all UserOrganizationLinks from source to dest, then delete source */
    transfer: "/api/v1/dashboard/organisation/transfer/",

    // MERGE (Preview + Execute)
    /** GET - Preview merge impact | PATCH - Execute merge */
    merge: (orgId: string) =>
      `/api/v1/dashboard/organisation/merge_organizations/${orgId}/`,

    // DEPARTMENTS
    /** GET - Paginated department list */
    departments: "/api/v1/dashboard/organisation/departments/",
    /** POST - Create department */
    departmentsCreate: "/api/v1/dashboard/organisation/departments/create/",
    /** PUT - Update department by id */
    departmentsEdit: (id: string) =>
      `/api/v1/dashboard/organisation/departments/edit/${id}/`,
    /** DELETE - Delete department by id */
    departmentsDelete: (id: string) =>
      `/api/v1/dashboard/organisation/departments/delete/${id}/`,

    // VERIFICATION
    /** GET - List unverified organizations (pending review) */
    verificationList: "/api/v1/dashboard/organisation/verify/list/",
    /** POST - Approve or reject an unverified org */
    verification: (uorgId: string) =>
      `/api/v1/dashboard/organisation/verify/${uorgId}/`,
  },

  // ============================================
  // Problem Statements
  // Base: /api/v1/dashboard/problem-statements/
  // All paths relative to /api/v1/dashboard/problem-statements/
  // Roles: Learner (no prefix) | Company (company/) | Admin (admin/)
  // ============================================
  problemStatements: {
    // ── §1 Learner / Public ──────────────────────────────────────
    /** GET - Paginated feed of Published statements (🌐 Public, optional auth for my_interaction) */
    feed: "/api/v1/dashboard/problem-statements/",
    /** GET - Single statement by UUID (🌐 Public; Draft/Unpublished returns 404 to learners) */
    detail: (id: string) => `/api/v1/dashboard/problem-statements/${id}/`,
    /** GET - Learner's current interaction ({ status, created_at, updated_at }); null if none */
    interaction: (id: string) =>
      `/api/v1/dashboard/problem-statements/${id}/interaction/`,
    /** PUT - Add / change interaction ({ status: "Trying" }) */
    interactionPut: (id: string) =>
      `/api/v1/dashboard/problem-statements/${id}/interaction/`,
    /** DELETE - Remove own interaction (still allowed after deadline) */
    interactionDelete: (id: string) =>
      `/api/v1/dashboard/problem-statements/${id}/interaction/`,
    /** GET - Interaction counts object ({ "Trying": N, "Submitted": M }) */
    interactionCounts: (id: string) =>
      `/api/v1/dashboard/problem-statements/${id}/interaction/counts/`,
    /** PUT - Submit or replace solution link ({ submission_url: "https://..." }) */
    submissionPut: (id: string) =>
      `/api/v1/dashboard/problem-statements/${id}/submission/`,
    /** DELETE - Withdraw submission (clears link and reverts status to Trying) */
    submissionDelete: (id: string) =>
      `/api/v1/dashboard/problem-statements/${id}/submission/`,

    // ── §2 Company Endpoints (company/) ─────────────────────────
    // Requires Company role + verified company. Only own company's statements.
    /** GET - Paginated list of company's own statements */
    companyList: "/api/v1/dashboard/problem-statements/company/",
    /** POST - Create a new problem statement (always created as Draft) */
    companyCreate: "/api/v1/dashboard/problem-statements/company/",
    /** GET - Single statement detail (own company only; another company's returns 404) */
    companyDetail: (id: string) =>
      `/api/v1/dashboard/problem-statements/company/${id}/`,
    /** PATCH - Partial update (same fields as create; works in any status) */
    companyUpdate: (id: string) =>
      `/api/v1/dashboard/problem-statements/company/${id}/`,
    /** DELETE - Permanently delete statement and all its interactions (confirm first) */
    companyDelete: (id: string) =>
      `/api/v1/dashboard/problem-statements/company/${id}/`,
    /** POST - Transition to Published; 409 if already published or deadline passed */
    companyPublish: (id: string) =>
      `/api/v1/dashboard/problem-statements/company/${id}/publish/`,
    /** POST - Transition to Unpublished; 409 if not currently Published */
    companyUnpublish: (id: string) =>
      `/api/v1/dashboard/problem-statements/company/${id}/unpublish/`,
    /** GET - Counts + paginated list of learners trying this statement */
    companyInteractions: (id: string) =>
      `/api/v1/dashboard/problem-statements/company/${id}/interactions/`,

    // ── §3 Admin Endpoints (admin/) ──────────────────────────────
    // Requires Admins role. Can act on any statement in any status.
    /** GET - All statements across all companies (extra filter: company_id) */
    adminList: "/api/v1/dashboard/problem-statements/admin/",
    /** POST - Create statement for any company (body must include company_id) */
    adminCreate: "/api/v1/dashboard/problem-statements/admin/",
    /** GET - Any single statement detail */
    adminDetail: (id: string) =>
      `/api/v1/dashboard/problem-statements/admin/${id}/`,
    /** PATCH - Update any statement (company cannot be changed) */
    adminUpdate: (id: string) =>
      `/api/v1/dashboard/problem-statements/admin/${id}/`,
    /** DELETE - Delete any statement (with its interactions) */
    adminDelete: (id: string) =>
      `/api/v1/dashboard/problem-statements/admin/${id}/`,
    /** POST - Publish any statement */
    adminPublish: (id: string) =>
      `/api/v1/dashboard/problem-statements/admin/${id}/publish/`,
    /** POST - Unpublish any statement */
    adminUnpublish: (id: string) =>
      `/api/v1/dashboard/problem-statements/admin/${id}/unpublish/`,
    /** GET - Counts + list of learners trying a statement */
    adminInteractions: (id: string) =>
      `/api/v1/dashboard/problem-statements/admin/${id}/interactions/`,
    /** DELETE - Remove a specific user's interaction (404 if it does not exist) */
    adminDeleteInteraction: (id: string, userId: string) =>
      `/api/v1/dashboard/problem-statements/admin/${id}/interactions/${userId}/`,
  },
} as const;

// Type for type-safe endpoint access
export type Endpoints = typeof endpoints;

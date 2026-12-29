/**
 * Register Client Component
 *
 * 📍 src/app/(auth)/register/register-client.tsx
 *
 * Orchestrates the signup flow:
 *   Step 1 — Basic info (name, email, password)
 *   Step 1b — Verify the email with a 6-digit code (not for Google signups)
 *   Step 2 — Role selection
 *   Step 3 — Role-specific details
 *
 * Routing after signup:
 *   Company  → POST /api/v1/dashboard/company/create/  → /dashboard  (own verification flow)
 *   Student/Mentor/Enabler → POST /api/v1/register/ → /onboarding/interests → role-based /dashboard
 */

"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { getApiErrorCode } from "@/api/errors";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  buildCompanySignupPayload,
  type CompanyDetailsValues,
  CompanySignupRequestSchema,
  type LearnerOrgType,
  type PreferredMentorTier,
  RegisterForm,
  RegisterRoleDetails,
  RegisterRoleSelection,
  type Role,
  useCompanyRegister,
  useRegister,
} from "@/features/auth";
import { SignupEmailVerifyStep } from "@/features/email-verification/components/signup-email-verify-step";
import {
  useCollegeSearch,
  useCommunities,
  useCompanies,
  useCreateOrganization,
  useDepartmentSearch,
  useRoles,
  useSelectOrganization,
} from "@/features/onboarding";
import { authStore } from "@/lib/auth";

interface RegisterClientProps {
  redirectUri?: string;
  referralId?: string;
  email?: string;
  fullName?: string;
  initialTempToken?: string | null;
}

type RegistrationStep = "basic" | "verify" | "role" | "details";

export function RegisterClient({
  redirectUri,
  referralId,
  email,
  fullName,
  initialTempToken,
}: RegisterClientProps) {
  const router = useRouter();

  const [tempToken] = useState<string | null>(initialTempToken || null);

  const isGoogleSignup = !!tempToken;

  const [step, setStep] = useState<RegistrationStep>(
    isGoogleSignup ? "role" : "basic",
  );

  const [basicData, setBasicData] = useState<{
    fullName: string;
    email: string;
    password: string;
  } | null>(() => {
    if (isGoogleSignup || email || fullName) {
      return {
        fullName: fullName || "",
        email: email || "",
        password: "",
      };
    }
    return null;
  });
  // The signup proof from register/email-code/verify/. Kept in memory only,
  // never stored in the browser; it is valid for an hour.
  const [emailVerificationToken, setEmailVerificationToken] = useState<
    string | null
  >(null);
  const [reverifyOpen, setReverifyOpen] = useState(false);
  const searchParams = useSearchParams();
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const hasClearedParams = useRef(false);
  useEffect(() => {
    if (hasClearedParams.current) return;
    const newParams = new URLSearchParams(searchParams.toString());
    if (newParams.has("email") || newParams.has("fullName")) {
      newParams.delete("email");
      newParams.delete("fullName");
      const queryString = newParams.toString();

      hasClearedParams.current = true;
      router.replace(
        queryString ? `?${queryString}` : window.location.pathname,
        { scroll: false },
      );
    }
  }, [searchParams, router]);

  // Mutations
  const register = useRegister();
  const companyRegister = useCompanyRegister();
  const createOrganization = useCreateOrganization();
  const selectOrganization = useSelectOrganization();

  // Reference data
  const [collegeSearch, setCollegeSearch] = useState("");
  const [departmentSearch, setDepartmentSearch] = useState("");
  const colleges = useCollegeSearch(collegeSearch);
  const departments = useDepartmentSearch(departmentSearch);
  const companies = useCompanies();
  const communities = useCommunities();
  const roles = useRoles(); // for resolving role title → DB UUID

  // ─── Step handlers ──────────────────────────────────────────

  const handleBasicInfoSubmit = (values: {
    fullName: string;
    email: string;
    password: string;
  }) => {
    const sameEmail =
      basicData?.email.trim().toLowerCase() ===
      values.email.trim().toLowerCase();
    const keepToken = Boolean(sameEmail && emailVerificationToken);
    if (!keepToken) setEmailVerificationToken(null);
    setBasicData(values);
    setStep(keepToken ? "role" : "verify");
  };

  const handleEmailVerified = (token: string) => {
    setEmailVerificationToken(token);
    setStep("role");
  };

  const handleReverified = (token: string) => {
    setEmailVerificationToken(token);
    setReverifyOpen(false);
    toast.success("Email confirmed. Submit again to create your account.");
  };

  // Sent with every password signup; a Google signup proves the address
  // with its tempToken instead.
  const signupProof = () => ({
    ...(isGoogleSignup && tempToken ? { tempToken } : {}),
    ...(!isGoogleSignup && emailVerificationToken
      ? { email_verification_token: emailVerificationToken }
      : {}),
  });

  const handleRoleSubmit = (role: Role) => {
    setSelectedRole(role);
    setStep("details");
  };

  // ─── Details submit: diverges by role ───────────────────────

  const handleDetailsSubmit = async (values: {
    // Student / Enabler
    college?: string;
    customCollege?: string;
    // Student / Mentor (College type)
    department?: string;
    graduationYear?: number;
    // Mentor (company) / Student (School, Company or Community type)
    organization?: string;
    customOrganization?: string;
    organizationType?: LearnerOrgType;
    isStudent?: boolean;
    role?: string;
    // Mentor-specific
    mentorType?: "ig" | "company";
    isFreelancer?: boolean;
    // Company
    companyName?: string;
    companyDescription?: string;
    industrySector?: string;
    websiteLink?: string;
    pocPhone?: string;
    companyLocation?: string;
  }) => {
    if (!basicData || !selectedRole) return;

    try {
      // ── Company: dedicated endpoint, no role UUID needed ─────
      if (selectedRole === "company") {
        await handleCompanySignup(values);
        return;
      }

      // ── Student / Mentor / Enabler: generic register endpoint ─
      await handleGenericSignup(values);
    } catch (error) {
      if (getApiErrorCode(error) === "email_verification_required") {
        if (isGoogleSignup) {
          // Google did not vouch for the address (email_verified false), and
          // a Google signup cannot carry a code's token instead.
          toast.error(
            "Google hasn't verified this email address. Sign up with your email and a password instead.",
          );
          return;
        }
        // The hour-long proof expired. Confirm the email again in a dialog
        // over the details form, which stays mounted so nothing typed is
        // lost.
        setEmailVerificationToken(null);
        setReverifyOpen(true);
      }
      // Anything else: handled by useRegister/useCompanyRegister/
      // useCreateOrganization/useSelectOrganization's own onError toasts.
    }
  };

  // ─── Company signup ──────────────────────────────────────────

  async function handleCompanySignup(values: CompanyDetailsValues) {
    if (!basicData || !values.companyName || !values.companyDescription) return;

    // Build and validate the company payload BEFORE creating the account:
    // the user is registered first, so a payload the backend would reject
    // must never get that far (it would leave an account with no company).
    const companyPayload = buildCompanySignupPayload(values);
    const checked = CompanySignupRequestSchema.safeParse(companyPayload);
    if (!checked.success) {
      toast.error(
        checked.error.issues[0]?.message ??
          "Please check your company details and try again.",
      );
      return;
    }

    const roleId = roles.getRoleId("Company");
    if (!roleId) {
      throw new Error(
        `Role list has not loaded yet or "Company" not found. Please try again.`,
      );
    }

    // 1. Register the user first to get authenticated
    await register.mutateAsync({
      user: {
        full_name: basicData.fullName,
        email: basicData.email,
        ...(isGoogleSignup ? {} : { password: basicData.password }),
        role: roleId,
      },
      referral: referralId ? { muid: referralId } : undefined,
      ...signupProof(),
    });

    // 2. Register the company
    await companyRegister.mutateAsync(checked.data);

    toast.success(
      "Company registration submitted! Awaiting admin verification.",
    );

    await authStore.clearTempToken();
    router.push("/dashboard");
  }

  // ─── Student / Mentor / Enabler signup ──────────────────────

  async function handleGenericSignup(values: {
    college?: string;
    customCollege?: string;
    department?: string;
    graduationYear?: number;
    organization?: string;
    customOrganization?: string;
    organizationType?: LearnerOrgType;
    isStudent?: boolean;
    role?: string;
    mentorType?: "ig" | "company";
    isFreelancer?: boolean;
  }) {
    if (!basicData || !selectedRole) return;

    // Learner who picked School / Company / Community (anything but College).
    // These link through /dashboard/user/organization/ after signup — the
    // register endpoint ignores org fields.
    const learnerOrgType =
      selectedRole === "student" && values.organizationType !== "College"
        ? values.organizationType
        : undefined;

    // 1. Resolve role title → DB UUID
    const roleTitle =
      selectedRole.charAt(0).toUpperCase() + selectedRole.slice(1);
    const roleId = roles.getRoleId(roleTitle);

    if (!roleId) {
      throw new Error(
        `Role list has not loaded yet or "${roleTitle}" not found. Please try again.`,
      );
    }

    // Mentor's IG / Company choice — stored by the backend so the mentor
    // application form can read it back from user info.
    const mentorTier: PreferredMentorTier | undefined =
      selectedRole === "mentor"
        ? values.isFreelancer || values.mentorType === "ig"
          ? "IG_MENTOR"
          : "COMPANY_MENTOR"
        : undefined;

    // 2. Register the user first — useRegister saves tokens after this resolves,
    //    so subsequent authenticated calls (org creation/selection) will have a valid token.
    const result = await register.mutateAsync({
      user: {
        full_name: basicData.fullName,
        email: basicData.email,
        ...(isGoogleSignup ? {} : { password: basicData.password }),
        role: roleId,
        ...(mentorTier ? { preferred_mentor_tier: mentorTier } : {}),
      },
      referral: referralId ? { muid: referralId } : undefined,
      ...signupProof(),
    });

    // 3. Now authenticated — handle org linking for student / enabler
    // Tracks whether a branch-specific success toast already fired below, so
    // the shared "Account created successfully!" toast at the end doesn't
    // duplicate it for the custom-org/college submission paths.
    let orgSubmittedForReview = false;

    if (learnerOrgType) {
      if (values.organization === "others" && values.customOrganization) {
        // Not in the list → submit an unverified org for admin review
        await createOrganization.mutateAsync({
          title: values.customOrganization,
          org_type: learnerOrgType,
        });
        toast.success(`${learnerOrgType} submitted for review!`);
        orgSubmittedForReview = true;
      } else if (values.organization) {
        await selectOrganization.mutateAsync({
          organization: values.organization,
          department: null,
          graduation_year: null,
          is_student: values.isStudent ?? true,
        });
      }
    } else if (selectedRole === "student" || selectedRole === "enabler") {
      if (values.college === "others" && values.customCollege) {
        // Submit unverified org for admin review
        const payload: {
          title: string;
          org_type: "College" | "Company";
          department?: string;
          graduation_year?: string;
        } = { title: values.customCollege, org_type: "College" };

        if (selectedRole === "student") {
          if (values.department) payload.department = values.department;
          if (values.graduationYear)
            payload.graduation_year = values.graduationYear.toString();
        }

        await createOrganization.mutateAsync(payload);
        toast.success("College submitted for review!");
        orgSubmittedForReview = true;
      } else if (values.college) {
        await selectOrganization.mutateAsync({
          organization: values.college,
          department: values.department ?? null,
          graduation_year: values.graduationYear ?? null,
          is_student: selectedRole === "student",
        });
      }
    }

    // 4. Handle org linking for mentor + build prefill URL params.
    //    URL params replace the old localStorage approach so commits pass the
    //    Husky no-localStorage rule. The params are relayed through
    //    interests-client.tsx and consumed by MentorOnboardingForm.
    let mentorCompany = "";
    let mentorOrgId = "";

    if (selectedRole === "mentor") {
      if (values.organization === "others" && values.customOrganization) {
        const orgType =
          values.organizationType === "College" ? "College" : "Company";
        const orgPayload: {
          title: string;
          org_type: "College" | "Company";
          department?: string;
          graduation_year?: string;
        } = { title: values.customOrganization, org_type: orgType };

        if (orgType === "College") {
          if (values.department) orgPayload.department = values.department;
          if (values.graduationYear)
            orgPayload.graduation_year = values.graduationYear.toString();
        }

        await createOrganization.mutateAsync(orgPayload);
        toast.success("Organization submitted for review!");
        orgSubmittedForReview = true;
      } else if (values.organization) {
        await selectOrganization.mutateAsync({
          organization: values.organization,
          department: values.department ?? null,
          graduation_year: values.graduationYear ?? null,
          is_student: false,
        });
      }

      // Build URL prefill params — company name and org UUID.
      // Resolve company display name and org UUID:
      //  • custom entry → typed text (no UUID yet, pending admin review)
      //  • existing company selected → look up title + use the ID as the UUID
      if (values.organization === "others" && values.customOrganization) {
        mentorCompany = values.customOrganization;
      } else if (values.organization) {
        mentorOrgId = values.organization;
        mentorCompany =
          companies.data?.find((c) => c.id === values.organization)?.title ??
          "";
      }
    }

    if (!orgSubmittedForReview) {
      toast.success("Account created successfully!");
    }

    await authStore.clearTempToken();

    // 5. Navigate to interests onboarding → role-based dashboard redirect
    //    happens inside interests-client.tsx after domains are selected.
    //    encodeURIComponent is required: a ruri can carry its own query string
    //    (e.g. dashboard/connect-discord?code=…) which would otherwise be
    //    parsed as sibling params here and lost.
    //
    //    Mentor prefill data (tier, company, org_id) is forwarded as URL params
    //    instead of localStorage so commits pass the Husky no-localStorage rule.
    const mentorParams = new URLSearchParams();
    if (mentorTier) mentorParams.set("mentor_tier", mentorTier);
    if (mentorCompany) mentorParams.set("mentor_company", mentorCompany);
    if (mentorOrgId) mentorParams.set("mentor_org_id", mentorOrgId);
    const mentorQuery = mentorParams.toString();

    const redirectPath = redirectUri
      ? `/onboarding/interests?ruri=${encodeURIComponent(redirectUri)}${
          mentorQuery ? `&${mentorQuery}` : ""
        }`
      : mentorQuery
        ? `/onboarding/interests?${mentorQuery}`
        : "/onboarding/interests";
    router.push(redirectPath);

    return result;
  }

  // ─── Back handlers ───────────────────────────────────────────

  const handleBackToBasic = () => setStep("basic");
  const handleBackToRole = () => setStep("role");

  // ─── Loading state ───────────────────────────────────────────

  const isLoading =
    register.isPending ||
    companyRegister.isPending ||
    createOrganization.isPending ||
    selectOrganization.isPending;

  // ─── Render ──────────────────────────────────────────────────

  if (step === "basic") {
    return (
      <RegisterForm
        onSubmit={handleBasicInfoSubmit}
        isLoading={isLoading}
        defaultValues={basicData || undefined}
      />
    );
  }

  if (step === "verify" && basicData) {
    return (
      <SignupEmailVerifyStep
        email={basicData.email}
        onVerified={handleEmailVerified}
        onEditEmail={handleBackToBasic}
      />
    );
  }

  if (step === "role") {
    return (
      <RegisterRoleSelection
        onSubmit={handleRoleSubmit}
        onBack={isGoogleSignup ? undefined : handleBackToBasic}
        isLoading={isLoading}
        defaultValue={selectedRole || undefined}
      />
    );
  }

  if (step === "details" && selectedRole) {
    return (
      <>
        <RegisterRoleDetails
          role={selectedRole}
          onSubmit={handleDetailsSubmit}
          onBack={handleBackToRole}
          isLoading={isLoading}
          colleges={colleges.data ?? []}
          departments={departments.data ?? []}
          companies={companies.data ?? []}
          communities={communities.data ?? []}
          isLoadingColleges={colleges.isFetching}
          isLoadingDepartments={departments.isFetching}
          isLoadingCompanies={companies.isLoading}
          isLoadingCommunities={communities.isLoading}
          onCollegeSearchChange={setCollegeSearch}
          onDepartmentSearchChange={setDepartmentSearch}
        />
        <Dialog open={reverifyOpen} onOpenChange={setReverifyOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogTitle className="sr-only">
              Confirm your email again
            </DialogTitle>
            <DialogDescription>
              Your email confirmation expired after an hour. Enter the new code
              to finish. Your details are kept.
            </DialogDescription>
            {reverifyOpen && basicData ? (
              <SignupEmailVerifyStep
                email={basicData.email}
                onVerified={handleReverified}
                onEditEmail={() => {
                  setReverifyOpen(false);
                  handleBackToBasic();
                }}
              />
            ) : null}
          </DialogContent>
        </Dialog>
      </>
    );
  }

  return null;
}
